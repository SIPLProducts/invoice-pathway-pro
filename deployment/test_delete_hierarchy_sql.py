"""Permanent hierarchy deletion and concurrency against isolated PostgreSQL, never SAP."""
import subprocess
import unittest
import test_posting_routes_sql as routes
import test_receipt_posting_targets_sql as base

ALT = '10000000-0000-4000-8000-000000000008'

class DeleteHierarchySQLTests(routes.PostingRoutesSQLTests):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.sql("CREATE TABLE receipt_grn_cancellations(gate_id text,state text);")
        cls.sql((base.ROOT/'drizzle/migrations/0038_delete_approval_hierarchy.sql').read_text())
        # Use the actual selected-approver snapshot trigger for submission/deletion races.
        cls.sql(f"""ALTER TABLE approval_hierarchies ADD COLUMN approver_user_ids uuid[];
ALTER TABLE receipt_approvals ADD COLUMN approver_user_ids uuid[], ADD COLUMN current_level integer DEFAULT 1;
UPDATE approval_hierarchies SET role_ids=ARRAY['{base.USER}'::uuid],approver_user_ids=ARRAY['{base.USER}'::uuid];
CREATE FUNCTION validate_approval_user_chain(uuid,uuid[],uuid[]) RETURNS void LANGUAGE plpgsql AS $$BEGIN RETURN; END$$;
CREATE FUNCTION receipt_approval_actor_allowed(text,integer) RETURNS boolean LANGUAGE sql AS $$SELECT true$$;""")
        source=(base.ROOT/'drizzle/migrations/0023_selected_approval_users.sql').read_text()
        cls.sql(source[source.index('CREATE OR REPLACE FUNCTION public.guard_receipt_approver_assignment()'):source.index('DO $$',source.index('CREATE OR REPLACE FUNCTION public.guard_receipt_approver_assignment()'))])

    def delete(self,t='DMR',p=base.PLANT):
        return f"SELECT delete_approval_hierarchy('{p}','{t}')"

    def test_delete_is_permanent_and_type_scoped(self):
        result=self.tx(self.delete()+";SELECT count(*) FROM approval_hierarchies WHERE receipt_type='DMR';SELECT count(*) FROM approval_hierarchies WHERE receipt_type='DSR';SELECT count(*) FROM approval_posting_configs c JOIN approval_hierarchies h ON h.id=c.hierarchy_id WHERE h.receipt_type='DSR'").splitlines()
        self.assertEqual(result[-3:],['0','1','2'])

    def test_delete_preserves_receipts_approvals_and_postings(self):
        q=self.route_command('DMR','GRN')+';'+self.delete()+";SELECT count(*) FROM receipt_records WHERE gate_id='DMR';SELECT count(*) FROM receipt_approvals WHERE gate_id='DMR';SELECT count(*) FROM receipt_postings WHERE gate_id='DMR'"
        self.assertEqual(self.tx(q).splitlines()[-3:],['1','1','1'])

    def test_delete_requires_edit_permission(self):
        self.denied("CREATE OR REPLACE FUNCTION has_permission(uuid,text,text) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;"+self.delete(),'edit permission required')

    def test_delete_requires_active_account(self):
        self.denied("UPDATE profiles SET status='inactive';"+self.delete(),'edit permission required')

    def test_delete_pending_is_refused(self):
        self.denied("UPDATE receipt_approvals SET status='Pending' WHERE gate_id='DMR';"+self.delete(),'Complete pending approval')

    def test_delete_unconfirmed_is_refused(self):
        for state in ['InFlight','Uncertain']:
            self.denied(self.route_command('DMR','GRN')+f";UPDATE receipt_postings SET state='{state}' WHERE gate_id='DMR';"+self.delete(),'Verify active or unconfirmed')

    def test_delete_unsubmitted_unconfirmed_is_refused(self):
        q=self.route_command('DMR','GRN')+f";UPDATE receipt_postings SET state='Uncertain' WHERE gate_id='DMR';DELETE FROM receipt_approvals WHERE gate_id='DMR';INSERT INTO dmr_approval_plant_checks VALUES('DMR','{base.USER}','{base.PLANT}',now()-interval '1 day');"+self.delete()
        self.denied(q,'Verify active or unconfirmed')

    def test_delete_active_cancellation_is_refused(self):
        for state in ['Reserved','Uncertain']:
            self.denied(f"INSERT INTO receipt_grn_cancellations VALUES('DMR','{state}');"+self.delete(),'Verify active or unconfirmed')

    def test_delete_other_plant_is_untouched(self):
        q=f"INSERT INTO plants VALUES('{ALT}','active',NULL,'2008');INSERT INTO approval_hierarchies(plant_id,receipt_type) VALUES('{ALT}','DMR');"+self.delete()+f";SELECT count(*) FROM approval_hierarchies WHERE plant_id='{ALT}'"
        self.assertEqual(self.tx(q).splitlines()[-1],'1')

    def test_no_hierarchy_manual_posting_is_allowed(self):
        q=self.delete()+f";DELETE FROM receipt_approvals WHERE gate_id='DMR';SELECT bind_receipt_posting_plant('{base.USER}','DMR','2007','GRN');"+self.route_command('DMR','GRN')
        self.assertEqual(self.tx(q).splitlines()[-1],'Manual')

    def test_no_hierarchy_automatic_posting_is_blocked(self):
        self.denied(self.delete()+';'+self.route_command('DMR','GRN',True),'enabled Automatic')

    def test_pending_approval_still_blocks_manual_without_hierarchy(self):
        self.denied(self.delete()+";UPDATE receipt_approvals SET status='Pending' WHERE gate_id='DMR';"+self.route_command('DMR','GRN'),'Complete the current approval')

    def test_delete_is_idempotent(self):
        self.assertEqual(self.tx(self.delete()+';'+self.delete()+";SELECT count(*) FROM approval_hierarchies WHERE receipt_type='DMR'").splitlines()[-1],'0')

    def test_anon_cannot_execute_delete(self):
        self.assertEqual(self.sql("SELECT has_function_privilege('anon','delete_approval_hierarchy(uuid,text)','EXECUTE')"),'f')

    def holder(self,sql):
        proc=subprocess.Popen(self.cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
        proc.stdin.write('BEGIN;'+sql+";SELECT 'locked';SELECT pg_sleep(0.7);COMMIT;\n")
        proc.stdin.close()
        while True:
            line=proc.stdout.readline()
            if 'locked' in line: break
            if not line: raise RuntimeError(proc.stderr.read())
        return proc

    def test_concurrent_posting_claim_prevents_deletion(self):
        holder=self.holder(self.route_command('DMR','GRN')+';'+self.route_command('DMR','GRN',action='claim'))
        try:
            self.denied(self.delete(),'Verify active or unconfirmed')
            self.assertEqual(holder.wait(timeout=5),0)
        finally:
            holder.wait(timeout=5)
            holder.stdout.close();holder.stderr.close()
            self.sql("DELETE FROM receipt_postings WHERE gate_id='DMR'")

    def test_concurrent_submission_prevents_deletion(self):
        self.sql("INSERT INTO receipt_records VALUES('SUBMIT-RACE','DMR')")
        holder=self.holder(f"INSERT INTO receipt_approvals(gate_id,plant_id,receipt_type,status,role_ids,round) VALUES('SUBMIT-RACE','{base.PLANT}','DMR','Pending',ARRAY['{base.USER}'::uuid],1)")
        try:
            self.denied(self.delete(),'Complete pending approval')
            self.assertEqual(holder.wait(timeout=5),0)
        finally:
            holder.wait(timeout=5)
            holder.stdout.close();holder.stderr.close()
            self.sql("DELETE FROM receipt_approvals WHERE gate_id='SUBMIT-RACE';DELETE FROM receipt_records WHERE gate_id='SUBMIT-RACE'")

    def test_deletion_first_blocks_a_new_submission(self):
        self.sql(f"INSERT INTO plants VALUES('{ALT}','active',NULL,'2008');INSERT INTO approval_hierarchies(plant_id,receipt_type,role_ids,approver_user_ids) VALUES('{ALT}','DSR',ARRAY['{base.USER}'::uuid],ARRAY['{base.USER}'::uuid]);INSERT INTO receipt_records VALUES('DELETE-RACE','DSR')")
        holder=self.holder(self.delete('DSR',ALT))
        try:
            self.denied(f"INSERT INTO receipt_approvals(gate_id,plant_id,receipt_type,status,role_ids,round) VALUES('DELETE-RACE','{ALT}','DSR','Pending',ARRAY['{base.USER}'::uuid],1)",'No approval hierarchy configured')
            self.assertEqual(holder.wait(timeout=5),0)
            self.assertEqual(self.sql("SELECT count(*) FROM receipt_approvals WHERE gate_id='DELETE-RACE'"),'0')
        finally:
            holder.wait(timeout=5)
            holder.stdout.close();holder.stderr.close()
            self.sql(f"DELETE FROM receipt_approvals WHERE gate_id='DELETE-RACE';DELETE FROM receipt_records WHERE gate_id='DELETE-RACE';DELETE FROM approval_hierarchies WHERE plant_id='{ALT}';DELETE FROM plants WHERE id='{ALT}'")

if __name__=='__main__': unittest.main()