#!/usr/bin/env bash
# Part 1.1.6. Offline checks are always executed. Live systemd user-manager run is opt-in.
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "PART 1.1.6: controlled systemd supervision laboratory"
python3 -m unittest discover -s "$ROOT" -p 'test_systemd_lab.py' -v
if [[ "${RUN_SYSTEMD_LAB:-0}" != "1" ]]; then
  echo "BLOCKED (not executed): live systemd user-manager restart experiment; opt in only on an isolated Linux VM via RUN_SYSTEMD_LAB=1"
  exit 0
fi
command -v systemd-run >/dev/null || { echo "BLOCKED: systemd-run absent" >&2; exit 2; }
command -v journalctl >/dev/null || { echo "BLOCKED: journalctl absent" >&2; exit 2; }
systemctl --user show-environment >/dev/null 2>&1 || { echo "BLOCKED: accessible systemd user manager absent" >&2; exit 2; }
command -v timeout >/dev/null || { echo "BLOCKED: GNU timeout missing" >&2; exit 2; }
# Persistent self-owned private temporary file records invocations; no privilege escalation.
LAB_DIR="$(mktemp -d -t systemd116.XXXXXXXX)"
chmod 700 "$LAB_DIR"
UNIT="academy-116-$RANDOM-$$"
UNIT="${UNIT,,}"
cleanup(){
  systemctl --user stop "$UNIT.service" >/dev/null 2>&1 || true
  systemctl --user reset-failed "$UNIT.service" >/dev/null 2>&1 || true
  rm -rf -- "$LAB_DIR"
}
trap cleanup EXIT
echo "Manager version: $(systemctl --version | head -1)"
echo "Kernel: $(uname -r); unit=$UNIT"
echo "Private marker: $LAB_DIR/invocations.log"
# Start limit intentionally bounds the educational crash loop.
timeout 12s systemd-run --user --unit "$UNIT" --collect \
 --property=Type=exec \
 --property=Restart=on-failure \
 --property=RestartSec=1s \
 --property=StartLimitIntervalSec=10s \
 --property=StartLimitBurst=3 \
 --property=Description="Owned systemd 1.1.6 training probe" \
 "$(command -v python3)" "$ROOT/lab_worker.py" --mode fail --marker "$LAB_DIR/invocations.log" --delay 0.04
sleep 5
echo "UNIT-SNAPSHOT:"
systemctl --user show "$UNIT.service" \
 -p ActiveState -p SubState -p Result -p MainPID -p ExecMainCode -p ExecMainStatus \
 -p NRestarts -p ControlGroup -p InvocationID -p After -p Wants -p Requires || true
echo "JOURNAL-SNAPSHOT:"
journalctl --user -u "$UNIT.service" --since "3 minutes ago" -o short-precise --no-pager -n 50 || true
echo "INVOCATIONS:"
cat "$LAB_DIR/invocations.log"
count="$(wc -l < "$LAB_DIR/invocations.log")"
if (( count < 2 || count > 4 )); then
 echo "INCONCLUSIVE: observed $count invocations (expected bounded restart), inspect manager timing and limits" >&2
 exit 3
fi
echo "RUNTIME-OBSERVED: bounded unit restarted $count invocations, verify journal and Result before claiming rate-limit state"
