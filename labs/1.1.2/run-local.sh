#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
WORK="$(mktemp -d)"
child=''
cleanup(){ if [[ -n "$child" ]]; then kill "$child" 2>/dev/null || true; wait "$child" 2>/dev/null || true; fi; rm -rf "$WORK"; }
trap cleanup EXIT
cc -std=c11 -Wall -Wextra -Werror -O0 -pthread "$ROOT/identity.c" -o "$WORK/identity"
printf '=== Environment ===\n'
uname -srmo
id -u
printf '=== fork with private data ===\n'
timeout 12 "$WORK/identity" fork | tee "$WORK/fork.txt"
grep -q 'fork-parent private_value=42' "$WORK/fork.txt"
grep -q 'fork-child private_value=99' "$WORK/fork.txt"
printf '=== exec retains process ID ===\n'
timeout 12 "$WORK/identity" exec | tee "$WORK/exec.txt"
python3 - "$WORK/exec.txt" <<'PY'
import re,sys
s=open(sys.argv[1]).read()
a=re.search(r'before-exec pid=(\d+)',s);b=re.search(r'after-exec pid=(\d+)',s)
assert a and b and a.group(1)==b.group(1),s
print('verification: before/after exec PID equal:',a.group(1))
PY
printf '=== per-thread TIDs and task directory ===\n'
"$WORK/identity" threads >"$WORK/threads.txt" & child=$!
sleep 0.35
ps -T -p "$child" -o pid,spid,ppid,stat,comm || true
printf '/proc/%s/task: ' "$child"
ls "/proc/$child/task" | tr '\n' ' '; printf '\n'
wait "$child"; child=''
cat "$WORK/threads.txt"
grep -q 'thread-task-count=4 shared-counter=3' "$WORK/threads.txt"
printf '=== deterministic subreaper reparenting ===\n'
timeout 12 "$WORK/identity" reparent | tee "$WORK/reparent.txt"
python3 - "$WORK/reparent.txt" <<'PY'
import re,sys
s=open(sys.argv[1]).read()
w=re.search(r'subreaper-watcher pid=(\d+)',s)
b=re.search(r'grandchild-before pid=(\d+) ppid=(\d+)',s)
a=re.search(r'grandchild-after pid=(\d+) ppid=(\d+)',s)
assert w and b and a and a.group(1)==b.group(1) and a.group(2)==w.group(1),s
print('verification: grandchild reparented to designated subreaper')
PY
printf '=== all bounded checks passed ===\n'
