"""Refresh secret-free deployment copies; canonical source remains authoritative."""
from pathlib import Path
import hashlib
import shutil

REPO = Path(__file__).resolve().parents[2]
DEST = REPO / 'deployment' / 'Backend'

def package():
    for name in ('migrations', 'functions'):
        target = DEST / name
        if target.exists():
            shutil.rmtree(target)
    for source, category in ((REPO / 'supabase/migrations', 'baseline'),
                             (REPO / 'drizzle/migrations', 'incremental')):
        target = DEST / 'migrations' / category
        target.mkdir(parents=True, exist_ok=True)
        for sql in sorted(source.glob('*.sql')):
            shutil.copyfile(sql, target / sql.name)
    shutil.copytree(REPO / 'supabase/functions', DEST / 'functions',
                    ignore=shutil.ignore_patterns('tests', '*.test.ts', '__pycache__'))
    files = sorted(path for folder in ('migrations', 'functions')
                   for path in (DEST / folder).rglob('*') if path.is_file())
    (DEST / 'SHA256SUMS').write_text(''.join(
        f'{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.relative_to(DEST).as_posix()}\n'
        for path in files))
    print(f'Packaged {len(files)} canonical files; no server actions performed.')

if __name__ == '__main__':
    package()