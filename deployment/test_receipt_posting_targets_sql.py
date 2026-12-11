"""Run receipt target contracts against disposable PostgreSQL, never SAP or Cloud."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
PG_BIN = Path(shutil.which('postgres') or '/usr/bin/postgres').resolve().parent
USER = '10000000-0000-4000-8000-000000000001'
PLANT = '10000000-0000-4000-8000-000000000002'

class ReceiptPostingTargetsSQLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = Path(tempfile.mkdtemp(prefix='receipt-targets-', dir='/tmp'))
        os.chown(cls.folder,65534,65534)
        cls.data=cls.folder/'data'
        cls.cmd=['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-h',str(cls.folder),'-p','55486','-U','tester','-d','postgres']
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'initdb'),'-D',str(cls.data),'-A','trust','-U','tester','--no-locale'],check=True,stdout=subprocess.DEVNULL)
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'pg_ctl'),'-D',str(cls.data),'-l',str(cls.folder/'server.log'),'-o',f'-k {cls.folder} -h "" -p 55486','-w','start'],check=True,stdout=subprocess.DEVNULL)
        cls.addClassCleanup(cls.stop)
        cls.sql(f'''CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '{USER}'::uuid $$;
CREATE FUNCTION public.has_permission(uuid,text,text) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
CREATE FUNCTION public.is_master_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.approval_actor_allowed(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
CREATE TABLE profiles(id uuid,status text,deleted_at timestamptz);
CREATE TABLE plants(id uuid PRIMARY KEY,status text,deleted_at timestamptz);
CREATE TABLE user_plants(user_id uuid,plant_id uuid);
CREATE TABLE approval_hierarchies(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),plant_id uuid,receipt_type text,role_ids uuid[],updated_by uuid,updated_at timestamptz);
CREATE TABLE receipt_records(gate_id text PRIMARY KEY,receipt_type text);
CREATE TABLE receipt_approvals(id uuid DEFAULT gen_random_uuid(),gate_id text,plant_id uuid,receipt_type text,role_ids uuid[],status text,round integer);
CREATE TABLE sap_api_configs(name text,config jsonb);
INSERT INTO profiles VALUES('{USER}','active',NULL);
INSERT INTO plants VALUES('{PLANT}','active',NULL);
INSERT INTO user_plants VALUES('{USER}','{PLANT}');
''')
        cls.sql((ROOT/'drizzle/migrations/0009_receipt_posting_orchestration.sql').read_text())
        cls.sql((ROOT/'drizzle/migrations/0018_independent_approval_posting_targets.sql').read_text())
        cls.sql((ROOT/'drizzle/migrations/0030_receipt_type_posting_targets.sql').read_text())
        for t in ('DMR','DSR','DER'):
            cls.sql(f"INSERT INTO receipt_records VALUES('{t}','{t}');INSERT INTO approval_hierarchies(plant_id,receipt_type) VALUES('{PLANT}','{t}');INSERT INTO receipt_approvals(gate_id,plant_id,receipt_type,status,round) VALUES('{t}','{PLANT}','{t}','Approved',1);")
        cls.sql("INSERT INTO approval_posting_configs SELECT id,'GRN','Automatic' FROM approval_hierarchies;INSERT INTO approval_posting_configs SELECT id,'SES','Manual' FROM approval_hierarchies;")
        cls.sql("INSERT INTO sap_api_configs VALUES('Action','{\"status\":\"Active\",\"method\":\"POST\",\"endpoint\":\"/sap/action\"}');")
    @classmethod
    def sql(cls,q): return subprocess.run(cls.cmd,input=q,text=True,capture_output=True,check=True).stdout.strip()
    @classmethod
    def stop(cls):
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'pg_ctl'),'-D',str(cls.data),'-m','immediate','-w','stop'],check=True,stdout=subprocess.DEVNULL)
        shutil.rmtree(cls.folder)
    def tx(self,q): return self.sql('BEGIN;'+q+';ROLLBACK;')
    def rejected(self,q):
        with self.assertRaises(subprocess.CalledProcessError) as error: self.tx(q)
        self.assertIn('DMR supports GRN only; DSR supports SES only',error.exception.stderr)
    def command(self,t,k,a): return f"SELECT (receipt_posting_command('{t}','{k}','{a}','Action','/sap/action','{{}}')).state"
    def test_dmr_read_filters_legacy_ses(self): self.assertEqual(self.sql(f"SELECT get_approval_posting_configs('{PLANT}','DMR')->0->>'posting_kind'"),'GRN')
    def test_dsr_read_filters_legacy_grn(self): self.assertEqual(self.sql(f"SELECT get_approval_posting_configs('{PLANT}','DSR')->0->>'posting_kind'"),'SES')
    def test_der_read_preserved(self): self.assertEqual(self.sql(f"SELECT jsonb_array_length(get_approval_posting_configs('{PLANT}','DER'))"),'2')
    def test_dmr_save_rejects_ses(self): self.rejected(f"SELECT save_approval_posting_configs('{PLANT}','DMR','[{{\"posting_kind\":\"SES\",\"posting_mode\":\"Automatic\"}}]')")
    def test_dsr_save_rejects_grn(self): self.rejected(f"SELECT save_approval_posting_configs('{PLANT}','DSR','[{{\"posting_kind\":\"GRN\",\"posting_mode\":\"Manual\"}}]')")
    def test_dmr_prepare_rejects_ses(self): self.rejected(self.command('DMR','SES','prepare'))
    def test_dsr_prepare_rejects_grn(self): self.rejected(self.command('DSR','GRN','prepare'))
    def test_dmr_claim_rejects_ses(self): self.rejected(self.command('DMR','SES','claim'))
    def test_dsr_claim_rejects_grn(self): self.rejected(self.command('DSR','GRN','claim'))
    def test_dmr_automatic_claim_rejects_ses(self): self.rejected("SELECT receipt_posting_command(_gate=>'DMR',_kind=>'SES',_action=>'claim',_automatic=>true)")
    def test_dsr_automatic_prepare_rejects_grn(self): self.rejected("SELECT receipt_posting_command(_gate=>'DSR',_kind=>'GRN',_action=>'prepare',_automatic=>true)")
    def test_legacy_inflight_outcome_can_still_be_recorded(self):
        token='10000000-0000-4000-8000-000000000009'
        query=f"INSERT INTO receipt_postings(gate_id,kind,mode,api_name,endpoint,request_body,created_by,state,claim_token,claimed_by) VALUES('DMR','SES','Manual','Action','/sap/action','{{}}','{USER}','InFlight','{token}','{USER}');SELECT (receipt_posting_command(_gate=>'DMR',_kind=>'SES',_action=>'finish',_token=>'{token}',_documents=>'[{{\"service_entry_sheet\":\"176\"}}]')).state"
        self.assertEqual(self.tx(query),'Posted')
    def test_dmr_valid_grn_prepare(self): self.assertEqual(self.tx(self.command('DMR','GRN','prepare')),'Prepared')
    def test_dsr_valid_ses_prepare(self): self.assertEqual(self.tx(self.command('DSR','SES','prepare')),'Prepared')
    def test_existing_settings_are_not_deleted(self): self.assertEqual(self.sql('SELECT count(*) FROM approval_posting_configs'),'6')

if __name__=='__main__': unittest.main()
