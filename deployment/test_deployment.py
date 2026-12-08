"""Offline checks: no services, database or SAP calls are made."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent

class DeploymentTests(unittest.TestCase):
    def test_backend_sql_copies_match_canonical_sources(self):
        for source, category in [('supabase/migrations', 'baseline'), ('drizzle/migrations', 'incremental')]:
            originals = sorted((ROOT.parent / source).glob('*.sql'))
            copies = sorted((ROOT / 'Backend/migrations' / category).glob('*.sql'))
            self.assertEqual([p.name for p in copies], [p.name for p in originals])
            for original, copy in zip(originals, copies):
                self.assertEqual(copy.read_bytes(), original.read_bytes())

    def test_backend_functions_include_all_runtime_sources(self):
        source = ROOT.parent / 'supabase/functions'
        expected = {p.relative_to(source) for p in source.rglob('*') if p.is_file()
                    and 'tests' not in p.relative_to(source).parts and not p.name.endswith('.test.ts')}
        packaged = ROOT / 'Backend/functions'
        actual = {p.relative_to(packaged) for p in packaged.rglob('*') if p.is_file()}
        self.assertEqual(actual, expected)
        for name in expected:
            self.assertEqual((packaged / name).read_bytes(), (source / name).read_bytes())

    def test_backend_manifest_checks_every_packaged_file(self):
        import hashlib
        backend = ROOT / 'Backend'
        recorded = set()
        for line in (backend / 'SHA256SUMS').read_text().splitlines():
            digest, name = line.split('  ', 1)
            self.assertEqual(hashlib.sha256((backend / name).read_bytes()).hexdigest(), digest)
            recorded.add(name)
        expected = {p.relative_to(backend).as_posix() for folder in ('migrations', 'functions')
                    for p in (backend / folder).rglob('*') if p.is_file()}
        self.assertEqual(recorded, expected)

    def test_environment_routes_are_separate(self):
        for environment, frontend, middleware in [('Quality', '8082', 8080), ('Production', '9000 ssl', 8081)]:
            config = (ROOT / 'Nginx' / f'DMR_{environment}').read_text()
            self.assertIn(f'listen {frontend};', config)
            self.assertIn(f'proxy_pass http://127.0.0.1:{middleware}/api/;', config)
            self.assertIn(f'/opt/DMR/{environment}/Frontend/dist;', config)

    def test_production_preserves_backend_paths_on_loopback_gateway(self):
        config = (ROOT / 'Nginx/DMR_Production').read_text()
        self.assertIn('location ~ ^/(auth|rest|functions|storage)/v1(?:/|$)', config)
        self.assertIn('proxy_pass http://127.0.0.1:8002;', config)
        self.assertNotIn('proxy_pass http://127.0.0.1:8002/;', config)

    def test_production_requires_https_and_matching_origins(self):
        config = (ROOT / 'Nginx/DMR_Production').read_text()
        self.assertIn('listen 9000 ssl;', config)
        self.assertIn('server_name 182.74.18.67;', config)
        self.assertIn('ssl_certificate_key /etc/nginx/tls/dmr-production/privkey.pem;', config)
        frontend = (ROOT / 'Production/Frontend/.env.example').read_text()
        middleware = (ROOT / 'Production/Middleware/.env.example').read_text()
        backend = (ROOT / 'Production/Backend/.env.example').read_text()
        origin = 'https://182.74.18.67:9000'
        self.assertIn(f'VITE_SUPABASE_URL={origin}\n', frontend)
        self.assertIn(f'ALLOWED_ORIGINS={origin}\n', middleware)
        self.assertIn(f'APP_BASE_URL={origin}\n', middleware)
        self.assertIn(f'SITE_URL={origin}\n', backend)
        self.assertIn(f'API_EXTERNAL_URL={origin}\n', backend)
        self.assertIn('SAP_AUTH_MODE=basic_stateless\n', middleware)

    def test_port_check_accepts_only_requested_public_ports(self):
        with tempfile.TemporaryDirectory() as tmp:
            ss = Path(tmp) / 'ss'
            ss.write_text('#!/bin/sh\nexit 0\n')
            ss.chmod(0o700)
            env = {**os.environ, 'PATH': tmp + ':' + os.environ['PATH']}
            script = str(ROOT / 'scripts/check-production-ports.sh')
            for port in ['443', '9000']:
                result = subprocess.run(['bash', script, port], env=env, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
                for checked in [port, '8081', '8002']:
                    self.assertIn(f'Port {checked} has no local TCP listener', result.stdout)
            result = subprocess.run(['bash', script, '8082'], env=env, capture_output=True)
            self.assertEqual(result.returncode, 2)

    def test_port_check_blocks_existing_listeners(self):
        with tempfile.TemporaryDirectory() as tmp:
            ss = Path(tmp) / 'ss'
            ss.write_text('#!/bin/sh\nprintf "LISTEN test\\n"\n')
            ss.chmod(0o700)
            result = subprocess.run(['bash', str(ROOT / 'scripts/check-production-ports.sh')],
                                    env={**os.environ, 'PATH': tmp + ':' + os.environ['PATH']},
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            self.assertIn('Port 9000 already has a listener', result.stdout)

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
