#!/usr/bin/env bash
set -euo pipefail
printf '=== shell wrapper waits for child ===\n'
bash -c 'sleep 0.75 & child=$!; printf "wrapper-shell pid=%s child=%s\n" "$BASHPID" "$child"; wait "$child"' & wrapper=$!
sleep 0.09
ps -o pid,ppid,pgid,comm -p "$wrapper" --ppid "$wrapper" || :
wait "$wrapper"
printf '=== shell exec replaces wrapper image ===\n'
bash -c 'printf "exec-wrapper-before pid=%s\n" "$BASHPID"; exec sleep 0.75' & exec_wrapper=$!
sleep 0.09
comm="$(cat "/proc/$exec_wrapper/comm")"
printf 'exec-wrapper-after same_pid=%s executable_comm=%s\n' "$exec_wrapper" "$comm"
[[ "$comm" == sleep ]]
wait "$exec_wrapper"
