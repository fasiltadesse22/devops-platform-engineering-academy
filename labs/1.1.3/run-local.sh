#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TEMP="$(mktemp -d)"
child=''
cleanup(){ if [[ -n "$child" ]]; then kill "$child" 2>/dev/null || :; wait "$child" 2>/dev/null || :; fi; rm -rf "$TEMP"; }
trap cleanup EXIT
cc -std=c11 -Wall -Wextra -Werror -O0 -pthread "$ROOT/task_states.c" -o "$TEMP/task_states"
echo "=== Provenance ==="
date -u +%FT%TZ; uname -srmo; getconf CLK_TCK; id -u
printf '=== CPU bound ===\n'; timeout 8 "$TEMP/task_states" cpu
printf '=== Timer sleeping ===\n'; timeout 8 "$TEMP/task_states" sleep
printf '=== Pipe event waiting ===\n'; timeout 8 "$TEMP/task_states" pipe
printf '=== Bounded contention (two workers, single allowed CPU) ===\n'; timeout 8 "$TEMP/task_states" contend
printf '=== Threads with distinct states ===\n'
"$TEMP/task_states" threads >"$TEMP/threads.log" & child=$!
sleep .14
ps -T -p "$child" -o pid,spid,stat,time,comm || :
for status in /proc/"$child"/task/*/status; do
  [[ -f "$status" ]] || continue
  echo "task $(basename "$(dirname "$status")"): $(grep -E '^State:' "$status" | sed -E 's/^[^:]*:[[:space:]]*//')"
done
wait "$child"; child=''; cat "$TEMP/threads.log"
printf '=== Similar elapsed time, different CPU mechanisms ===\n'
timeout 8 "$TEMP/task_states" latency-cpu
timeout 8 "$TEMP/task_states" latency-wait
printf '=== Read-only system context (not task attribution) ===\n'
cat /proc/loadavg
if [[ -r /proc/pressure/cpu ]]; then sed -n '1,2p' /proc/pressure/cpu; fi
printf '=== Completed bounded lab ===\n'
