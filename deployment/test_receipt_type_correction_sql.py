"""Check canonical type correction in isolated PostgreSQL; never SAP or app records."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
ACTOR = '10000000-0000-4000-8000-000000000001'
PLANT = '10000000-0000-4000-8000-000000000002'
ROLE = '10000000-0000-4000-8000-000000000003'

class ReceiptTypeCorrectionSQLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = Path(tempfile.mkdtemp(prefix='receipt-types-', dir='/tmp'))
        os.chown(cls.folder,65534,65534)
        cls.bin = Path(shutil.which('postgres')).resolve().parent
        cls.cmd = ['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-h',str(cls.folder),'-p','55488','-U','tester','-d','postgres']
        subprocess.run(['runuser','-u','nobody','--',str(cls.bin/'initdb'),'-D',str(cls.folder/'data'),'-A','trust','-U','tester','--no-locale'],check=True,stdout=subprocess.DEVNULL)
        subprocess.run(['runuser','-u','nobody','--',str(cls.bin/'pg_ctl'),'-D',str(cls.folder/'data'),'-l',str(cls.folder/'server.log'),'-o',f'-k {cls.folder} -h "" -p 55488','-w','start'],check=True,stdout=subprocess.DEVNULL)
        cls.addClassCleanup(cls.stop)
        cls.sql(f"""CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.role',true),'service_role') $$;
CREATE FUNCTION has_permission(uuid,text,text) RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.permission',true),'yes')='yes' $$;
CREATE FUNCTION is_master_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE TABLE profiles(id uuid,status text,deleted_at timestamptz);
CREATE TABLE plants(id uuid PRIMARY KEY,code text,status text,deleted_at timestamptz);
CREATE TABLE user_plants(user_id uuid,plant_id uuid);
CREATE TABLE user_roles(user_id uuid,role_id uuid,plant_id uuid);
CREATE TABLE roles(id uuid,status text,deleted_at timestamptz);
CREATE TABLE screens(id uuid,key text);
CREATE TABLE screen_permissions(role_id uuid,screen_id uuid,can_view boolean,can_edit boolean);
CREATE TABLE receipt_records(gate_id text PRIMARY KEY,receipt_type text,created_by uuid,created_at timestamptz DEFAULT now());
CREATE TABLE receipt_approvals(gate_id text); CREATE TABLE receipt_postings(gate_id text);
CREATE TABLE receipt_grn_cancellations(gate_id text); CREATE TABLE dmr_invoice_attachments(gate_id text);
CREATE TABLE receipt_events(gate_id text,event text,user_id uuid,summary jsonb);
INSERT INTO profiles VALUES('{ACTOR}','active',NULL);
INSERT INTO plants VALUES('{PLANT}','2007','active',NULL);
INSERT INTO user_plants VALUES('{ACTOR}','{PLANT}');
INSERT INTO user_roles VALUES('{ACTOR}','{ROLE}','{PLANT}');
INSERT INTO roles VALUES('{ROLE}','active',NULL);
INSERT INTO screens VALUES('{ROLE}','dmr_change');
INSERT INTO screen_permissions VALUES('{ROLE}','{ROLE}',true,true);
INSERT INTO receipt_records(gate_id,receipt_type,created_by) VALUES('2007260128','DMR','{ACTOR}');
INSERT INTO receipt_events VALUES('2007260128','created','{ACTOR}','{{"type":"DMR"}}');
""")
        cls.sql((ROOT/'drizzle/migrations/0034_guarded_receipt_type_correction.sql').read_text())
    @classmethod
    def sql(cls, query): return subprocess.run(cls.cmd,input=query,text=True,capture_output=True,check=True).stdout.strip()
    @classmethod
    def stop(cls):
        subprocess.run(['runuser','-u','nobody','--',str(cls.bin/'pg_ctl'),'-D',str(cls.folder/'data'),'-m','immediate','-w','stop'],check=True,stdout=subprocess.DEVNULL)
        shutil.rmtree(cls.folder)
    def command(self,target='DSR',expected='DMR',code='2007'):
        return f"SELECT correct_receipt_type('{ACTOR}','2007260128','{expected}','{target}','{code}')->>'receiptType';"
    def reject(self,prefix,message):
        with self.assertRaises(subprocess.CalledProcessError) as error: self.sql('BEGIN;'+prefix+self.command()+'ROLLBACK;')
        self.assertIn(message,error.exception.stderr)
    def test_exact_dsr_and_der_correction_preserves_creation_evidence(self):
        for target in ['DSR','DER']:
            result=self.sql('BEGIN;'+self.command(target)+f"SELECT receipt_type FROM receipt_records; SELECT summary->>'type' FROM receipt_events WHERE event='created'; SELECT summary->>'previous_type' FROM receipt_events WHERE summary->>'action'='type_corrected'; SELECT created_by FROM receipt_records; ROLLBACK;")
            self.assertEqual(result.splitlines(),[target,target,'DMR','DMR',ACTOR])
    def test_stale_type_is_blocked(self):
        with self.assertRaises(subprocess.CalledProcessError) as error: self.sql(self.command(expected='DER'))
        self.assertIn('Receipt type changed',error.exception.stderr)
    def test_no_access(self): self.reject("SET LOCAL test.permission='no';",'Change DMR access required')
    def test_no_plant_membership(self): self.reject('DELETE FROM user_plants;','verified plant required')
    def test_other_plant_role_cannot_substitute(self): self.reject("UPDATE user_roles SET plant_id='10000000-0000-4000-8000-000000000004';",'verified plant required')
    def test_all_dependencies_block(self):
        for table in ['receipt_approvals','receipt_postings','receipt_grn_cancellations','dmr_invoice_attachments']:
            self.reject(f"INSERT INTO {table} VALUES('2007260128');",'administrator review required')
    def test_old_sap_posting_event_blocks(self): self.reject(f"INSERT INTO receipt_events VALUES('2007260128','ses_posted','{ACTOR}','{{}}');",'administrator review required')
    def test_browser_cannot_call_correction(self):
        self.assertEqual(self.sql("SELECT has_function_privilege('authenticated','correct_receipt_type(uuid,text,text,text,text)','EXECUTE'),has_function_privilege('anon','correct_receipt_type(uuid,text,text,text,text)','EXECUTE');"),'f|f')
        self.reject("SET LOCAL test.role='authenticated';",'Server-verified receipt plant required')

if __name__ == '__main__': unittest.main()