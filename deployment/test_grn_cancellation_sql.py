"""Receipt-scoped cancellation tests in a disposable socket-only database; never Cloud."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
PG_BIN = Path(shutil.which('postgres') or '/usr/bin/postgres').resolve().parent
USER = '00000000-0000-4000-8000-000000000001'
OTHER = '00000000-0000-4000-8000-000000000002'
PLANT = '00000000-0000-4000-8000-000000000010'
ROLE = '00000000-0000-4000-8000-000000000020'
DOCS = "'[{\"material_doc\":\"5000001882\",\"material_doc_year\":\"2026\"}]'::jsonb"

class GrnCancellationSQLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = Path(tempfile.mkdtemp(prefix='grn-cancel-sql-', dir='/tmp'))
        os.chown(cls.folder,65534,65534)
        cls.data = cls.folder/'data'
        cls.cmd=['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-h',str(cls.folder),'-p','55485','-U','tester','-d','postgres']
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'initdb'),'-D',str(cls.data),'-A','trust','-U','tester','--no-locale'],check=True,stdout=subprocess.DEVNULL)
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'pg_ctl'),'-D',str(cls.data),'-l',str(cls.folder/'server.log'),'-o',f'-k {cls.folder} -h "" -p 55485','-w','start'],check=True,stdout=subprocess.DEVNULL)
        cls.addClassCleanup(cls.stop)
        cls.sql('''CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('test.role',true),''),'service_role') $$;
CREATE TABLE profiles(id uuid PRIMARY KEY,status text,deleted_at timestamptz);
CREATE TABLE plants(id uuid PRIMARY KEY,status text,deleted_at timestamptz);
CREATE TABLE roles(id uuid PRIMARY KEY,status text,deleted_at timestamptz,is_master boolean);
CREATE TABLE user_plants(user_id uuid,plant_id uuid);
CREATE TABLE user_roles(user_id uuid,role_id uuid,plant_id uuid);
CREATE TABLE screens(id uuid PRIMARY KEY,key text);
CREATE TABLE screen_permissions(role_id uuid,screen_id uuid,can_view boolean,can_create boolean,can_edit boolean,can_approve boolean);
CREATE TABLE receipt_records(gate_id text PRIMARY KEY);
CREATE TABLE receipt_approvals(id uuid DEFAULT gen_random_uuid(),gate_id text,plant_id uuid,status text,round integer,role_ids uuid[],approver_user_ids uuid[]);
CREATE TABLE receipt_postings(id uuid DEFAULT gen_random_uuid(),gate_id text,kind text,state text,updated_at timestamptz,documents jsonb,approval_round integer,request_body jsonb,verified_cancellation jsonb,cancelled_approval_round integer,claim_token uuid,claimed_by uuid,review_note text);
CREATE TABLE receipt_events(gate_id text,event text,summary jsonb,user_id uuid);
CREATE FUNCTION public.is_master_admin(_actor uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.has_permission(_user_id uuid,_screen_key text,_action text) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN screen_permissions sp ON sp.role_id=ur.role_id JOIN screens s ON s.id=sp.screen_id WHERE ur.user_id=_user_id AND s.key=_screen_key AND sp.can_view AND CASE _action WHEN 'create' THEN sp.can_create WHEN 'edit' THEN sp.can_edit ELSE sp.can_view END) $$;
''')
        source=(ROOT/'drizzle/migrations/0023_selected_approval_users.sql').read_text()
        start=source.index('CREATE OR REPLACE FUNCTION public.approval_user_eligible')
        end=source.index('REVOKE ALL ON FUNCTION public.approval_user_eligible',start)
        cls.sql(source[start:end])
        source=(ROOT/'drizzle/migrations/0013_verified_grn_cancellation_reposting.sql').read_text()
        start=source.index('CREATE OR REPLACE FUNCTION public.confirm_grn_cancellation')
        end=source.index('DO $$ DECLARE d text',start)
        cls.sql(source[start:end].replace("public.has_permission(_actor,'grn','create')","public.has_permission(_actor,'grn_create','create')"))
        cls.sql((ROOT/'drizzle/migrations/0028_receipt_scoped_approver_grn_cancellation.sql').read_text())
        cls.sql((ROOT/'drizzle/migrations/0029_grn_cancellation_selected_role_access.sql').read_text())
        cls.sql(f"""INSERT INTO profiles VALUES('{USER}','active',NULL),('{OTHER}','active',NULL);
INSERT INTO plants VALUES('{PLANT}','active',NULL);
INSERT INTO roles VALUES('{ROLE}','active',NULL,false);
INSERT INTO user_plants VALUES('{USER}','{PLANT}'),('{OTHER}','{PLANT}');
INSERT INTO user_roles VALUES('{USER}','{ROLE}',NULL),('{OTHER}','{ROLE}',NULL);
INSERT INTO screens VALUES('00000000-0000-4000-8000-000000000030','approvals'),('00000000-0000-4000-8000-000000000031','grn_create');
INSERT INTO screen_permissions VALUES('{ROLE}','00000000-0000-4000-8000-000000000030',true,false,false,true);
INSERT INTO receipt_records VALUES('2007260107');
INSERT INTO receipt_approvals(gate_id,plant_id,status,round,role_ids,approver_user_ids) VALUES('2007260107','{PLANT}','Approved',1,ARRAY['{ROLE}']::uuid[],ARRAY['{USER}']::uuid[]);
INSERT INTO receipt_postings(gate_id,kind,state,updated_at,documents,approval_round,request_body) VALUES('2007260107','GRN','Posted','2026-12-11T09:00:00Z',{DOCS},1,'{{}}');""")

    @classmethod
    def sql(cls,query):
        return subprocess.run(cls.cmd,input=query,text=True,capture_output=True,check=True).stdout.strip()
    @classmethod
    def stop(cls):
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'pg_ctl'),'-D',str(cls.data),'-m','immediate','-w','stop'],check=True,stdout=subprocess.DEVNULL)
        shutil.rmtree(cls.folder)
    def tx(self,query): return self.sql('BEGIN;'+query+';ROLLBACK;')
    def allowed(self,user=USER,role=ROLE): return f"SELECT grn_cancel_actor_allowed('{user}','2007260107','{role}',false)"
    def claim(self): return f"SELECT (claim_grn_cancellation('{USER}','2007260107','{ROLE}','2026-12-11T09:00:00Z',1,{DOCS})).state"
    def rejected(self,query):
        with self.assertRaises(subprocess.CalledProcessError): self.tx(query)

    def test_assigned_approver_without_grn_access(self): self.assertEqual(self.sql(self.allowed()),'t')
    def test_same_role_unselected_user(self): self.assertEqual(self.sql(self.allowed(OTHER)),'f')
    def test_unassigned_selected_role(self): self.assertEqual(self.sql(self.allowed(role=PLANT)),'f')
    def test_inactive_profile(self): self.assertEqual(self.tx(f"UPDATE profiles SET status='inactive' WHERE id='{USER}';"+self.allowed()),'f')
    def test_wrong_plant(self): self.assertEqual(self.tx(f"DELETE FROM user_plants WHERE user_id='{USER}';"+self.allowed()),'f')
    def test_inactive_role(self): self.assertEqual(self.tx('UPDATE roles SET status=\'inactive\';'+self.allowed()),'f')
    def test_another_role_cannot_supply_selected_role_access(self):
        other_role='00000000-0000-4000-8000-000000000021'
        self.assertEqual(self.tx(f"INSERT INTO roles VALUES('{other_role}','active',NULL,false);INSERT INTO user_roles VALUES('{USER}','{other_role}',NULL);INSERT INTO screen_permissions VALUES('{other_role}','00000000-0000-4000-8000-000000000030',true,false,false,true);UPDATE screen_permissions SET can_view=false WHERE role_id='{ROLE}';"+self.allowed()),'f')
    def test_pending_approval(self): self.assertEqual(self.tx("UPDATE receipt_approvals SET status='Pending';"+self.allowed()),'f')
    def test_legacy_round(self): self.assertEqual(self.tx('UPDATE receipt_approvals SET approver_user_ids=NULL;'+self.allowed(OTHER)),'t')
    def test_writer_is_preserved(self): self.assertEqual(self.tx(f"INSERT INTO screen_permissions VALUES('{ROLE}','00000000-0000-4000-8000-000000000031',true,true,false,false);"+self.allowed(OTHER)),'t')
    def test_claim_is_reserved(self): self.assertEqual(self.tx(self.claim()),'Reserved')
    def test_stale_round(self): self.rejected('UPDATE receipt_approvals SET round=2;'+self.claim())
    def test_stale_posting(self): self.rejected("UPDATE receipt_postings SET updated_at=now();"+self.claim())
    def test_missing_year(self): self.rejected("UPDATE receipt_postings SET documents='[{\"material_doc\":\"5000001882\"}]';"+self.claim())
    def test_duplicate_claim(self): self.rejected(self.claim()+';'+self.claim())
    def test_uncertain_attempt_blocks_retry(self): self.rejected(self.claim()+";SELECT finish_grn_cancellation('2007260107',(SELECT token FROM receipt_grn_cancellations),false);"+self.claim())
    def test_definite_rejection_allows_new_confirmation(self): self.assertEqual(self.tx(self.claim()+";SELECT finish_grn_cancellation('2007260107',(SELECT token FROM receipt_grn_cancellations),true);"+self.claim()).splitlines()[-1],'Reserved')
    def test_verification_is_atomic_and_preserves_request(self):
        reversals="'[{\"gate_id\":\"2007260107\",\"material_doc\":\"5000001883\",\"material_doc_year\":\"2026\",\"cancel_ref_doc\":\"5000001882\",\"cancel_ref_year\":\"2026\"}]'::jsonb"
        result=self.tx(self.claim()+f";SELECT (confirm_grn_cancellation('{USER}','2007260107','2026-12-11T09:00:00Z',{reversals})).state;SELECT state FROM receipt_grn_cancellations;SELECT request_body FROM receipt_postings")
        self.assertEqual(result.splitlines(),['Reserved','Cancelled','Verified','{}'])
    def test_browser_cannot_claim_or_read_reservations(self):
        self.rejected('SET ROLE authenticated;'+self.claim())
        self.rejected('SET ROLE authenticated;SELECT * FROM receipt_grn_cancellations')

if __name__=='__main__': unittest.main()
