#!/usr/bin/env bash
# Bounded localhost-only integration; no PetClinic or system-wide processes altered.
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "Part 1.1.7 local readiness/transaction/drain experiments"
python3 -m unittest discover -v -s "$ROOT" -p 'test_readiness.py'
echo "LOCAL-TOY-RUNTIME-VERIFIED: HTTP observations only, NOT PetClinic JVM readiness, supervised restart or Spring shutdown"
