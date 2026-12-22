"""Exercise invoice RLS against disposable PostgreSQL, never Cloud or SAP."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]

class InvoiceAccessSQLTests(unittest.TestCase):
    def test_saved_invoice_screen_access_and_private_staging(self):
        folder = Path(tempfile.mkdtemp(prefix='invoice-access-', dir='/tmp'))
        os.chown(folder, 65534, 65534)
        binary = Path(shutil.which('postgres')).resolve().parent
        data = folder / 'data'
        def pg(*args):
            return subprocess.run(['runuser', '-u', 'nobody', '--', *map(str, args)], check=True, capture_output=True, text=True)
        started = False
        try:
            pg(binary / 'initdb', '-D', data, '-A', 'trust', '-U', 'tester', '--no-locale')
            pg(binary / 'pg_ctl', '-D', data, '-l', folder / 'server.log', '-o', f'-k {folder} -h "" -p 55489', '-w', 'start')
            started = True
            cmd = ['psql', '-X', '-v', 'ON_ERROR_STOP=1', '-h', str(folder), '-p', '55489', '-U', 'tester']
            subprocess.run(cmd + ['-d', 'postgres', '-c', 'CREATE DATABASE dmr_attachments_test'], check=True, capture_output=True, text=True)
            result = subprocess.run(cmd + ['-d', 'dmr_attachments_test', '-f', str(ROOT / 'src/test/dmrAttachments.sql')], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        finally:
            if started:
                pg(binary / 'pg_ctl', '-D', data, '-m', 'immediate', '-w', 'stop')
            shutil.rmtree(folder)

if __name__ == '__main__':
    unittest.main()