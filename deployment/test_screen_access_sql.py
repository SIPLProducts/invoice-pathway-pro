"""Exercise the canonical permission migrations in a disposable, socket-only PostgreSQL."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
PG_BIN = Path(shutil.which('postgres') or '/usr/bin/postgres').resolve().parent
MIGRATIONS = [ROOT / 'drizzle/migrations/0026_independent_screen_permissions.sql', ROOT / 'drizzle/migrations/0027_screen_permission_role_union.sql']
USER = '10000000-0000-4000-8000-000000000001'
ROLE = '10000000-0000-4000-8000-000000000002'

class ScreenAccessSQLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = Path(tempfile.mkdtemp(prefix='screen-access-sql-', dir='/tmp'))
        os.chown(cls.folder, 65534, 65534)
        cls.data = cls.folder / 'data'
        cls.cmd = ['psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', str(cls.folder), '-p', '55484', '-U', 'tester', '-d', 'postgres']
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'initdb'),'-D',str(cls.data),'-A','trust','-U','tester','--no-locale'], check=True, stdout=subprocess.DEVNULL)
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'pg_ctl'),'-D',str(cls.data),'-l',str(cls.folder/'server.log'),'-o',f'-k {cls.folder} -h "" -p 55484','-w','start'],check=True,stdout=subprocess.DEVNULL)
        cls.addClassCleanup(cls.stop)
        cls.sql('''CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;
CREATE TABLE public.roles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text,status text DEFAULT 'active',deleted_at timestamptz,is_master boolean DEFAULT false);
CREATE TABLE public.profiles(id uuid PRIMARY KEY,status text DEFAULT 'active',deleted_at timestamptz);
CREATE TABLE public.user_roles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,role_id uuid);
CREATE TABLE public.screens(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),key text UNIQUE,name text,route text,sort_order integer);
CREATE TABLE public.screen_permissions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),role_id uuid,screen_id uuid,can_view boolean DEFAULT false,can_create boolean DEFAULT false,can_edit boolean DEFAULT false,can_delete boolean DEFAULT false,can_approve boolean DEFAULT false,UNIQUE(role_id,screen_id));
CREATE FUNCTION public.is_master_admin(uid uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles ur JOIN public.roles r ON r.id=ur.role_id WHERE ur.user_id=uid AND r.is_master AND r.status='active' AND r.deleted_at IS NULL) $$;
CREATE TABLE public.approval_hierarchies(id uuid); CREATE TABLE public.approval_posting_configs(id uuid);
CREATE TABLE public.sap_api_configs(id uuid); CREATE TABLE public.receipt_events(user_id uuid,event text);
CREATE POLICY screen_permissions_write ON public.screen_permissions TO authenticated USING(true) WITH CHECK(true);
CREATE POLICY approval_hierarchy_read ON public.approval_hierarchies FOR SELECT TO authenticated USING(true);
CREATE POLICY approval_posting_configs_read ON public.approval_posting_configs FOR SELECT TO authenticated USING(true);
CREATE POLICY "Authenticated users can insert sap api configs" ON public.sap_api_configs FOR INSERT TO authenticated WITH CHECK(true);
CREATE POLICY "Authenticated users can update sap api configs" ON public.sap_api_configs FOR UPDATE TO authenticated USING(true) WITH CHECK(true);
CREATE POLICY "Authenticated users can delete sap api configs" ON public.sap_api_configs FOR DELETE TO authenticated USING(true);
CREATE POLICY receipt_events_append ON public.receipt_events FOR INSERT TO authenticated WITH CHECK(true);
''')
        cls.sql(f"INSERT INTO public.profiles(id) VALUES('{USER}'); INSERT INTO public.roles(id,name) VALUES('{ROLE}','Old role'); INSERT INTO public.user_roles(user_id,role_id) VALUES('{USER}','{ROLE}'); INSERT INTO public.screens(key,name,sort_order) VALUES('dmr','DMR',1),('grn','GRN',2),('sap_module','SAP Module',3),('role_management','Roles',4); INSERT INTO public.screen_permissions(role_id,screen_id,can_view,can_create,can_edit) SELECT '{ROLE}',id,true,key='grn',key IN ('sap_module','role_management') FROM public.screens;")
        cls.sql('\n'.join(path.read_text() for path in MIGRATIONS))

    @classmethod
    def stop(cls):
        subprocess.run(['runuser','-u','nobody','--',str(PG_BIN/'pg_ctl'),'-D',str(cls.data),'-m','immediate','-w','stop'],check=True,stdout=subprocess.DEVNULL)
        shutil.rmtree(cls.folder)

    @classmethod
    def sql(cls, query):
        return subprocess.run(cls.cmd,input=query,text=True,capture_output=True,check=True).stdout.strip()

    def transaction(self, query):
        return self.sql('BEGIN;\n'+query+'\nROLLBACK;')

    def test_old_route_requirements_are_preserved(self):
        self.assertEqual(self.sql("SELECT string_agg(key||':'||can_view::text,',' ORDER BY key) FROM screen_permissions p JOIN screens s ON s.id=p.screen_id WHERE key IN ('dmr_all','dmr_create','dmr_change');"),'dmr_all:true,dmr_change:false,dmr_create:false')

    def test_all_dmr_never_grants_create_dmr(self):
        self.assertEqual(self.sql(f"SELECT has_permission('{USER}','dmr_all','view'),has_permission('{USER}','dmr_create','view');"),'t|f')

    def test_disabling_one_grn_screen_does_not_disable_ses(self):
        self.assertEqual(self.transaction(f"UPDATE screen_permissions SET can_view=false WHERE screen_id=(SELECT id FROM screens WHERE key='grn_create'); SELECT has_permission('{USER}','grn_create','create'),has_permission('{USER}','ses_create','create');"),'f|t')

    def test_repeated_migration_does_not_overwrite_leaf_choices(self):
        query="UPDATE screen_permissions SET can_view=false WHERE screen_id=(SELECT id FROM screens WHERE key='dmr_all');\n"+'\n'.join(path.read_text() for path in MIGRATIONS)+f"\nSELECT has_permission('{USER}','dmr_all','view'),(SELECT count(*) FROM screens WHERE key='dmr_all');"
        self.assertEqual(self.transaction(query),'f|1')

    def test_active_roles_combine_for_the_same_screen_only(self):
        self.assertEqual(self.transaction(f"INSERT INTO roles(id,name) VALUES('10000000-0000-4000-8000-000000000003','Second role'); INSERT INTO user_roles(user_id,role_id) VALUES('{USER}','10000000-0000-4000-8000-000000000003'); UPDATE screen_permissions SET can_view=true,can_create=false WHERE role_id='{ROLE}' AND screen_id=(SELECT id FROM screens WHERE key='dmr_create'); INSERT INTO screen_permissions(role_id,screen_id,can_view,can_create) SELECT '10000000-0000-4000-8000-000000000003',id,false,true FROM screens WHERE key='dmr_create'; SELECT has_permission('{USER}','dmr_create','create'),has_permission('{USER}','dmr_change','view');"),'t|f')

    def test_disabled_access_blocks_stored_action(self):
        self.assertEqual(self.transaction(f"UPDATE screen_permissions SET can_view=false,can_create=true WHERE screen_id=(SELECT id FROM screens WHERE key='ses_create'); SELECT has_permission('{USER}','ses_create','create');"),'f')

    def test_inactive_role_cannot_grant_access(self):
        self.assertEqual(self.transaction(f"UPDATE roles SET status='inactive' WHERE id='{ROLE}'; SELECT has_permission('{USER}','dmr_all','view');"),'f')

if __name__ == '__main__':
    unittest.main()
