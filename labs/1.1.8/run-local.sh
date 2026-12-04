#!/usr/bin/env bash
# Part 1.1.8: isolated, bounded Linux/procfs descriptor ownership experiment.
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[[ "$(uname -s)" == "Linux" ]] || { echo "BLOCKED: Linux /proc required" >&2; exit 2; }
[[ -d "/proc/self/fd" ]] || { echo "BLOCKED: procfs FD view unavailable" >&2; exit 2; }
command -v python3 >/dev/null || { echo "BLOCKED: python3 not installed" >&2; exit 2; }
echo "PART 1.1.8 Linux FD ownership laboratory — kernel $(uname -r), Python $(python3 --version 2>&1)"
python3 -m unittest discover -s "$ROOT" -p 'test_fd_lab.py' -v
echo "RUNTIME-VERIFIED: owned disposable file, pipe, fork/exec and loopback socket observations only."
echo "PetClinic JVM FD counts, real service traffic, RLIMIT exhaustion and TCP-state analysis NOT EXECUTED."
