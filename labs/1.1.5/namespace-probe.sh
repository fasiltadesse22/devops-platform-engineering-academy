#!/usr/bin/env bash
# Optional child namespace only. Never target or alter host PID 1.
set -euo pipefail
if ! command -v unshare >/dev/null;then echo 'G-BLOCKED: unshare unavailable';exit 0;fi
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
set +e
timeout 6 unshare --user --map-root-user --pid --fork --mount-proc sh -c '
 printf "G-namespace init PID=%s PPID=%s\n" "$$" "$PPID"
 grep "^NSpid:" /proc/self/status || :
 sleep .2 & c=$!
 printf "G-child visible_PID=%s\n" "$c"
 wait "$c"
 echo "G-init waited for child"
' >"$tmp/out" 2>"$tmp/error"
result=$?
set -e
if [[ $result == 0 ]];then
 echo 'G-VERIFIED: disposable namespace init and child wait'
 cat "$tmp/out"
else
 printf 'G-BLOCKED: user/PID namespace unavailable or denied (exit=%s)\n' "$result"
 sed -n '1,4p' "$tmp/error"
fi
