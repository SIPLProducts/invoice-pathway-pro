#!/usr/bin/env bash
set -euo pipefail
if [[ $# -ne 1 || ! -d "$1" ]]; then
  echo "Usage: bash build-frontend.sh /opt/DMR/Quality/Frontend" >&2; exit 1
fi
cd "$1"
[[ -f package-lock.json && -f package.json ]] || { echo "Frontend source and lockfile are required." >&2; exit 1; }
[[ -f .env.production.local ]] || { echo "Configure .env.production.local using the deployment template first." >&2; exit 1; }
node <<'JS'
const fs = require('fs');
const values = {};
for (const line of fs.readFileSync('.env.production.local', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^\s*(VITE_[A-Z_]+)\s*=\s*(.*?)\s*$/);
  if (match) values[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
}
try { new URL(values.VITE_SUPABASE_URL); } catch { throw new Error('Set a valid backend URL.'); }
if (!values.VITE_SUPABASE_PUBLISHABLE_KEY) throw new Error('Set the matching public/anon key privately.');
try {
 const payload = JSON.parse(Buffer.from(values.VITE_SUPABASE_PUBLISHABLE_KEY.split('.')[1], 'base64url').toString());
 if (payload.role !== 'anon') throw new Error('Only an anon key belongs in the frontend.');
} catch (error) {
 if (!values.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) throw new Error('Use a public/anon key, never a service key.');
}
JS
if [[ -d dist ]]; then
  backup_dir="../Backup/frontend-$(date -u +%Y%m%dT%H%M%SZ)-$$"
  mkdir -p "$backup_dir"
  cp -a dist "$backup_dir/"
fi
npm ci
npm run build
printf '%s\n' "Built frontend; no services restarted."
