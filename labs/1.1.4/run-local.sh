#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
cleanup(){ rm -rf "$TMP"; }
trap cleanup EXIT
cc -std=c11 -Wall -Wextra -Werror -O0 -pthread "$ROOT/signal_lab.c" -o "$TMP/signal_lab"
printf '=== Actual runtime provenance ===\n'
date -u +%FT%TZ
uname -srmo
cc --version | head -1
for scenario in term-default term-handled int-targeted escalate masks eintr restart exits; do
 printf '\n=== %s ===\n' "$scenario"
 timeout 7 "$TMP/signal_lab" "$scenario"
done
printf '\n=== SIGINT generated on a private controlling PTY ===\n'
timeout 7 python3 "$ROOT/pty_sigint.py"
printf '\n=== wrapper vs exec topology ===\n'
timeout 8 bash "$ROOT/launchers.sh"
printf '\n=== all bounded signal labs passed ===\n'
