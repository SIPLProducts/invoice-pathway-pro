"""Offline checks: no services, database or SAP calls are made."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent

class DeploymentTests(unittest.TestCase):
    def test_environment_routes_are_separate(self):
        for environment, frontend, middleware in [('Quality', 8082, 8080), ('Production', 8083, 8081)]:
            config = (ROOT / 'Nginx' / f'DMR_{environment}').read_text()
            self.assertIn(f'listen {frontend};', config)
            self.assertIn(f'proxy_pass http://127.0.0.1:{middleware}/api/;', config)
            self.assertIn(f'/opt/DMR/{environment}/Frontend/dist;', config)

    def test_upgrade_requires_confirmation(self):
        result = subprocess.run(['bash', str(ROOT / 'scripts/apply-posting-upgrade.sh')], capture_output=True)
        self.assertNotEqual(result.returncode, 0)

    def test_upgrade_includes_both_canonical_migrations_in_one_transaction(self):
        with tempfile.TemporaryDirectory() as tmp:
            command = Path(tmp) / 'docker'
            command.write_text('#!/bin/sh\ncat\n')
            command.chmod(0o700)
            result = subprocess.run(['bash', str(ROOT / 'scripts/apply-posting-upgrade.sh'), 'test-only', '--backup-and-prerequisites-confirmed'], env={**os.environ, 'PATH': tmp + ':' + os.environ['PATH']}, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertTrue(result.stdout.startswith('BEGIN;'))
            self.assertTrue(result.stdout.rstrip().endswith('COMMIT;'))
            repo = ROOT.parent
            for name in ['0018_independent_approval_posting_targets.sql', '0019_serialize_legacy_posting_settings.sql']:
                self.assertIn((repo / 'drizzle/migrations' / name).read_text(), result.stdout)

    def test_frontend_requires_environment_before_install(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name in ['package.json', 'package-lock.json']:
                (Path(tmp) / name).write_text('{}')
            result = subprocess.run(['bash', str(ROOT / 'scripts/build-frontend.sh'), tmp], capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b'Configure .env.production.local', result.stderr)

    def test_frontend_uses_lockfile_and_rejects_service_key(self):
        import base64, json
        with tempfile.TemporaryDirectory() as tmp:
            location = Path(tmp)
            for name in ['package.json', 'package-lock.json']:
                (location / name).write_text('{}')
            npm = location / 'npm'
            npm.write_text('#!/bin/sh\nprintf "%s\\n" "$*" >> "$CALL_LOG"\n')
            npm.chmod(0o700)
            env = {**os.environ, 'PATH': tmp + ':' + os.environ['PATH'], 'CALL_LOG': tmp + '/calls'}
            config = location / '.env.production.local'
            for role, expected in [('service_role', False), ('anon', True)]:
                payload = base64.urlsafe_b64encode(json.dumps({'role': role}).encode()).decode().rstrip('=')
                config.write_text(f'VITE_SUPABASE_URL=http://192.168.1.40:8001\nVITE_SUPABASE_PUBLISHABLE_KEY=test.{payload}.test\n')
                result = subprocess.run(['bash', str(ROOT / 'scripts/build-frontend.sh'), tmp], env=env, capture_output=True)
                self.assertEqual(result.returncode == 0, expected)
                if not expected:
                    self.assertFalse((location / 'calls').exists())
            self.assertEqual((location / 'calls').read_text().splitlines(), ['ci', 'run build'])

if __name__ == '__main__':
    unittest.main()
