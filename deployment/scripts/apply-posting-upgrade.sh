#!/usr/bin/env bash
set -euo pipefail
if [[ $# -ne 2 || "$2" != "--backup-and-prerequisites-confirmed" ]]; then
  echo "Usage: bash apply-posting-upgrade.sh EXISTING_DB_CONTAINER --backup-and-prerequisites-confirmed" >&2
  echo "First back up the database and confirm migrations through 0017 are applied." >&2
  exit 1
fi
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
first="$root/drizzle/migrations/0018_independent_approval_posting_targets.sql"
second="$root/drizzle/migrations/0019_serialize_legacy_posting_settings.sql"
[[ -f "$first" && -f "$second" ]] || { echo "Run from a complete repository checkout." >&2; exit 1; }
# Resolve no container names automatically: the operator must choose the real target.
{
  printf '%s\n' 'BEGIN;' "DO \$\$ BEGIN IF to_regclass('public.approval_posting_configs') IS NOT NULL THEN RAISE EXCEPTION 'Already applied or partially installed: review migration state, do not rerun'; END IF; END \$\$;"
  cat "$first"
  printf '\n'
  cat "$second"
  printf '\nCOMMIT;\n'
} | docker exec -i "$1" psql -X -U postgres -d postgres -v ON_ERROR_STOP=1
