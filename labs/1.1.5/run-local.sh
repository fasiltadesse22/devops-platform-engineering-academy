#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cc -std=c11 -Wall -Wextra -Werror -O0 -pthread "$ROOT/lifecycle_lab.c" -o "$TMP/lifecycle_lab"
echo '=== Provenance ==='
date -u +%FT%TZ
uname -srmo
cc --version | head -1
id -u
printf 'Host PID1 executable (read-only): '; cat /proc/1/comm
for scenario in A B C D E F H;do
 echo "=== LAB $scenario ==="
 timeout 8 "$TMP/lifecycle_lab" "$scenario"
done
echo '=== LAB G (optional PID namespace) ==='
bash "$ROOT/namespace-probe.sh"
echo '=== Bounded lifecycle lab completed; G may be BLOCKED ==='
