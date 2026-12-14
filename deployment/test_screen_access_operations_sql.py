"""Test Access normalization on disposable PostgreSQL; never connect to Quality/Production."""
from test_screen_access_sql import ScreenAccessSQLTests, ROOT, USER, ROLE
import unittest

MIGRATION = ROOT / 'drizzle/migrations/0032_normalize_screen_access_operations.sql'

class ScreenAccessOperationsTests(ScreenAccessSQLTests):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.sql(MIGRATION.read_text())

    def test_checked_create_access_grants_create_and_workflow_contract(self):
        self.assertEqual(self.transaction(f"UPDATE screen_permissions SET can_view=true,can_create=false WHERE screen_id=(SELECT id FROM screens WHERE key='dmr_create'); SELECT has_permission('{USER}','dmr_create','create'),has_permission('{USER}','dmr','create');"), 't|t')

    def test_checked_change_access_grants_edit_not_create(self):
        self.assertEqual(self.transaction(f"UPDATE screen_permissions SET can_view=true,can_edit=false WHERE screen_id=(SELECT id FROM screens WHERE key='dmr_change'); SELECT has_permission('{USER}','dmr_change','edit'),has_permission('{USER}','dmr_create','create');"), 't|f')

    def test_approvals_access_enables_approve_not_writer_flags(self):
        self.assertEqual(self.transaction(f"INSERT INTO screen_permissions(role_id,screen_id,can_view) SELECT '{ROLE}',id,true FROM screens WHERE key='approvals' ON CONFLICT(role_id,screen_id) DO UPDATE SET can_view=true; SELECT can_approve,can_create,can_delete FROM screen_permissions p JOIN screens s ON s.id=p.screen_id WHERE s.key='approvals';"), 't|f|f')

    def test_read_only_screen_does_not_gain_writes(self):
        self.assertEqual(self.transaction(f"INSERT INTO screen_permissions(role_id,screen_id,can_view,can_create,can_edit,can_delete) SELECT '{ROLE}',id,true,true,true,true FROM screens WHERE key='grn_material_documents' ON CONFLICT(role_id,screen_id) DO UPDATE SET can_view=true,can_create=true,can_edit=true,can_delete=true; SELECT can_create,can_edit,can_delete FROM screen_permissions p JOIN screens s ON s.id=p.screen_id WHERE s.key='grn_material_documents';"), 'f|f|f')

    def test_hidden_legacy_flags_remain_unchanged(self):
        self.assertEqual(self.transaction("UPDATE screen_permissions SET can_view=false,can_create=true,can_edit=true WHERE screen_id=(SELECT id FROM screens WHERE key='dmr');\n"+MIGRATION.read_text()+"\nSELECT can_view,can_create,can_edit FROM screen_permissions p JOIN screens s ON s.id=p.screen_id WHERE s.key='dmr';"), 'f|t|t')

    def test_replay_keeps_unchecked_access_disabled(self):
        self.assertEqual(self.transaction("UPDATE screen_permissions SET can_view=false WHERE screen_id=(SELECT id FROM screens WHERE key='grn_create');\n"+MIGRATION.read_text()+"\nSELECT can_view,can_create FROM screen_permissions p JOIN screens s ON s.id=p.screen_id WHERE s.key='grn_create';"), 'f|f')

if __name__ == '__main__':
    unittest.main()