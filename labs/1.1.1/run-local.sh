#!/usr/bin/env bash
# Bounded, user-owned Linux exec image demonstration. Do not run on production.
set -u -o pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
WORK="$(mktemp -d)"
child=''
cleanup() {
  if [[ -n "$child" ]]; then kill "$child" 2>/dev/null || true; wait "$child" 2>/dev/null || true; fi
  rm -rf "$WORK"
}
trap cleanup EXIT
cc -Wall -Wextra -O0 "$ROOT/target.c" -o "$WORK/target" || exit 1
cc -Wall -Wextra -O0 "$ROOT/launcher.c" -o "$WORK/launcher" || exit 1
echo "Environment: $(uname -srm); compiler $(cc --version | head -1)"
file "$WORK/target"
readelf -l "$WORK/target" | grep -E 'INTERP|Requesting program interpreter' || true
echo "=== builtin versus external ==="
type cd; type -a echo
echo "=== execve replacement ==="
"$WORK/launcher" "$WORK/target" > "$WORK/run.out" 2>&1 &
child=$!
sleep 0.4
ps -p "$child" -o pid=,ppid=,stat=,comm=,args= || true
readlink "/proc/$child/exe" || true
awk '/^(Name|Pid|PPid|Uid|Gid|Threads):/ {print}' "/proc/$child/status" || true
if wait "$child"; then code=0; else code=$?; fi
child=''
echo "Target exit status: $code"
cat "$WORK/run.out"
echo "=== errno classification ==="
cp "$WORK/target" "$WORK/no-exec"
chmod 0644 "$WORK/no-exec"
"$WORK/launcher" "$WORK/no-exec" || true
"$WORK/launcher" "$WORK/missing-bin" || true
printf '%s\n' 'not an executable format' > "$WORK/invalid-elf"
chmod 0755 "$WORK/invalid-elf"
"$WORK/launcher" "$WORK/invalid-elf" || true
echo "=== compiled binary hashes ==="
sha256sum "$WORK/launcher" "$WORK/target"
echo "Sandbox cleanup will remove: $WORK"
