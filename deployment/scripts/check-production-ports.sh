#!/usr/bin/env bash
# Read-only check on the Ubuntu deployment server; does not prove router availability.
set -euo pipefail
public_port=${1:-9000}
case "$public_port" in 443|9000) ;; *) echo 'Choose HTTPS port 443 or 9000.' >&2; exit 2 ;; esac
command -v ss >/dev/null || { echo 'Install iproute2 for ss.' >&2; exit 2; }
failed=0
for port in "$public_port" 8081 8002; do
    if ss -H -ltn "sport = :$port" | grep -q .; then
        echo "Port $port already has a listener; identify its owner before deploying."
        failed=1
    else
        echo "Port $port has no local TCP listener; router/firewall still require review."
    fi
done
exit "$failed"