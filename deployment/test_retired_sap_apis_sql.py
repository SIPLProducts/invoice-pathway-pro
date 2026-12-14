"""Verify retirement SQL on temporary tables only; never alter application records."""
from pathlib import Path
import subprocess
import unittest

SQL = (Path(__file__).resolve().parents[1] / 'drizzle/migrations/0033_retire_unwanted_sap_apis.sql').read_text().replace('public.sap_api_configs', 'retirement_test')
class RetirementTests(unittest.TestCase):
    def run_sql(self, assertions):
        script = """BEGIN;
CREATE TEMP TABLE retirement_test (name text, config jsonb);
INSERT INTO retirement_test VALUES ('ZUI_Gate_Service','{}'), ('ZMRB_Inward_Inspection','{}'), ('Create DMR','{"method":"POST"}'), ('Update DMR Based on Gate ID','{"method":"PATCH"}');
""" + SQL + assertions + '\nROLLBACK;'
        result = subprocess.run(['psql', '-X', '-v', 'ON_ERROR_STOP=1', '-qAt'], input=script, text=True, capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout.strip()
    def test_only_requested_names_deleted(self):
        self.assertEqual(self.run_sql("SELECT string_agg(name,',' ORDER BY name) FROM retirement_test;"), 'Create DMR,Update DMR Based on Gate ID')
    def test_retired_names_cannot_return(self):
        for name in ['ZUI_Gate_Service', 'ZMRB_Inward_Inspection', ' zui_gate_service ', ' zmrb_inward_inspection ']:
            self.run_sql(f"""DO $$ BEGIN
BEGIN
INSERT INTO retirement_test VALUES ('{name}','{{}}');
RAISE EXCEPTION 'Retired name was allowed';
EXCEPTION WHEN check_violation THEN NULL;
END;
END $$;""")
    def test_unrelated_configurations_remain_unchanged(self):
        self.assertEqual(self.run_sql("SELECT config->>'method' FROM retirement_test WHERE name='Create DMR';"), 'POST')
if __name__ == '__main__':
    unittest.main()
