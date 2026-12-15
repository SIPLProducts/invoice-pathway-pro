"""Independent route authorization, using an isolated PostgreSQL cluster, never SAP."""
import json
import subprocess
import unittest
import test_receipt_posting_targets_sql as base
from pathlib import Path

class PostingRoutesSQLTests(base.ReceiptPostingTargetsSQLTests):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.sql("ALTER TABLE plants ADD COLUMN code text;UPDATE plants SET code='2007';CREATE TABLE dmr_approval_plant_checks(gate_id text,actor_id uuid,plant_id uuid,expires_at timestamptz,PRIMARY KEY(gate_id,actor_id));")
        cls.sql((base.ROOT/'drizzle/migrations/0011_allow_final_approver_automatic_grn_preparation.sql').read_text())
        cls.sql((base.ROOT/'drizzle/migrations/0012_preserve_original_posting_claim_branch.sql').read_text())
        try: cls.sql((base.ROOT/'drizzle/migrations/0037_independent_posting_routes.sql').read_text())
        except subprocess.CalledProcessError as e: raise RuntimeError(e.stderr) from e
    def save(self,t,k,m,a):
        rows=json.dumps([dict(posting_kind=k,posting_mode='Automatic' if a else 'Manual',manual_enabled=m,automatic_enabled=a)])
        return f"SELECT save_approval_posting_configs('{base.PLANT}','{t}','{rows}')"
    def route_command(self,t,k,auto=False,action='prepare'):
        return f"SELECT (receipt_posting_command(_gate=>'{t}',_kind=>'{k}',_action=>'{action}',_api=>'Action',_endpoint=>'/sap/action',_body=>'{{}}',_automatic=>{str(auto).lower()})).mode"
    def denied(self,q,reason):
        with self.assertRaises(subprocess.CalledProcessError) as e: self.tx(q)
        self.assertIn(reason,e.exception.stderr)
    def test_independent_choices_roundtrip(self):
        for t,k in [('DMR','GRN'),('DSR','SES')]:
            for m,a in [(True,False),(False,True),(True,True)]:
                actual=json.loads(self.tx(self.save(t,k,m,a)+f";SELECT get_approval_posting_configs('{base.PLANT}','{t}')").splitlines()[-1])[0]
                self.assertEqual((actual['manual_enabled'],actual['automatic_enabled']),(m,a))
    def test_neither_rejected(self): self.denied(self.save('DMR','GRN',False,False),'Select Manual or Automatic')
    def test_empty_rejected(self): self.denied(f"SELECT save_approval_posting_configs('{base.PLANT}','DMR','[]')",'at least one')
    def test_backfill_preserves_manual_and_automatic(self):
        rows=json.loads(self.sql(f"SELECT get_approval_posting_configs('{base.PLANT}','DMR')")); self.assertTrue(rows[0]['manual_enabled']);self.assertTrue(rows[0]['automatic_enabled'])
    def test_automatic_only_blocks_manual_prepare(self):
        for t,k in [('DMR','GRN'),('DSR','SES')]: self.denied(self.save(t,k,False,True)+';'+self.route_command(t,k),'Automatic posting only')
    def test_manual_only_blocks_automatic_prepare(self):
        for t,k in [('DMR','GRN'),('DSR','SES')]: self.denied(self.save(t,k,True,False)+';'+self.route_command(t,k,True),'enabled Automatic')
    def test_both_dispatch_modes_remain_explicit(self):
        for t,k in [('DMR','GRN'),('DSR','SES')]:
            for auto in (False,True): self.assertEqual(self.tx(self.save(t,k,True,True)+';'+self.route_command(t,k,auto)).splitlines()[-1],'Automatic' if auto else 'Manual')
    def test_settings_change_blocks_stale_manual_claim(self): self.denied(self.save('DMR','GRN',True,True)+';'+self.route_command('DMR','GRN')+';'+self.save('DMR','GRN',False,True)+';'+self.route_command('DMR','GRN',action='claim'),'Automatic posting only')
    def test_settings_change_blocks_stale_automatic_claim(self): self.denied(self.save('DMR','GRN',True,True)+';'+self.route_command('DMR','GRN',True)+';'+self.save('DMR','GRN',True,False)+';'+self.route_command('DMR','GRN',True,'claim'),'enabled Automatic')
    def test_pending_approval_cannot_be_bypassed(self): self.denied("UPDATE receipt_approvals SET status='Pending' WHERE gate_id='DMR';"+self.route_command('DMR','GRN'),'Complete the current approval')
    def test_no_approval_needs_verified_plant(self): self.denied("DELETE FROM receipt_approvals WHERE gate_id='DMR';"+self.route_command('DMR','GRN'),'Verify the receipt SAP plant')
    def test_no_approval_manual_works_with_bound_plant(self):
        for t,k in [('DMR','GRN'),('DSR','SES')]:
            q=self.save(t,k,True,True)+f";DELETE FROM receipt_approvals WHERE gate_id='{t}';SELECT bind_receipt_posting_plant('{base.USER}','{t}','2007','{k}');"+self.route_command(t,k)
            self.assertEqual(self.tx(q).splitlines()[-1],'Manual')
    def test_no_approval_automatic_only_blocks_manual(self): self.denied(self.save('DMR','GRN',False,True)+f";DELETE FROM receipt_approvals WHERE gate_id='DMR';SELECT bind_receipt_posting_plant('{base.USER}','DMR','2007','GRN');"+self.route_command('DMR','GRN'),'Automatic posting only')
    def test_expired_binding_blocks(self): self.denied(f"DELETE FROM receipt_approvals WHERE gate_id='DMR';INSERT INTO dmr_approval_plant_checks VALUES('DMR','{base.USER}','{base.PLANT}',now()-interval '1 second');"+self.route_command('DMR','GRN'),'Verify the receipt SAP plant')
    def test_binding_requires_correct_plant_and_type(self):
        self.denied(f"SELECT bind_receipt_posting_plant('{base.USER}','DMR','missing','GRN')",'registered active')
        self.denied(f"SELECT bind_receipt_posting_plant('{base.USER}','DMR','2007','SES')",'matching posting target')
    def test_browser_cannot_forge_binding(self): self.assertEqual(self.sql("SELECT has_function_privilege('authenticated','bind_receipt_posting_plant(uuid,text,text,text)','EXECUTE')"),'f')
    def test_legacy_save_preserves_manual_disabled(self):
        q=self.save('DER','GRN',False,True)+f";SELECT save_posting_config('{base.PLANT}','DER','SES','Manual');SELECT manual_enabled FROM approval_posting_configs c JOIN approval_hierarchies h ON h.id=c.hierarchy_id WHERE h.receipt_type='DER' AND c.kind='GRN'"
        self.assertEqual(self.tx(q).splitlines()[-1],'f')
    def test_posting_permission_and_plant_membership_still_required(self):
        self.denied(f"DELETE FROM user_plants WHERE user_id='{base.USER}';SELECT bind_receipt_posting_plant('{base.USER}','DMR','2007','GRN')",'Plant assignment required')
        self.denied(f"DELETE FROM user_plants WHERE user_id='{base.USER}';"+self.route_command('DMR','GRN'),'Posting permission and plant assignment required')
    def test_settings_permission_still_required(self):
        self.denied("CREATE OR REPLACE FUNCTION has_permission(uuid,text,text) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;"+self.save('DMR','GRN',False,True),'Not allowed to configure posting')
    def test_final_approval_required_for_automatic_only(self):
        self.denied(self.save('DMR','GRN',False,True)+";UPDATE receipt_approvals SET status='Pending' WHERE gate_id='DMR';"+self.route_command('DMR','GRN',True),'Final approval')
    def test_existing_safety_locks_survive_settings_changes(self):
        for state in ['Posted','Uncertain','InFlight']:
            self.denied(self.route_command('DMR','GRN')+f";UPDATE receipt_postings SET state='{state}' WHERE gate_id='DMR';"+self.save('DMR','GRN',True,True)+';'+self.route_command('DMR','GRN'),'Posting already sent or uncertain')
    # Parent cases rely on empty-array removal / legacy mode defaults; retain applicable target/lock coverage only.
    def test_dmr_automatic_claim_rejects_ses(self): self.denied(self.route_command('DMR','SES',True,'claim'),'DMR supports GRN only')
    def test_dsr_automatic_prepare_rejects_grn(self): self.denied(self.route_command('DSR','GRN',True),'DMR supports GRN only')

if __name__=='__main__': unittest.main()
