#!/usr/bin/env python3
"""Disposable process with explicit, observable exit semantics; never a PetClinic service."""
import argparse
import os
from pathlib import Path
import time

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--mode", choices=("ok","fail","fail-until","hold"), required=True)
    p.add_argument("--marker", required=True)
    p.add_argument("--delay", type=float, default=0.05)
    a = p.parse_args()
    marker = Path(a.marker)
    if not marker.is_absolute() or not marker.parent.is_dir():
        p.error("marker must be an absolute path in an existing private directory")
    existing = marker.read_text().splitlines() if marker.exists() else []
    count = len(existing) + 1
    with marker.open("a", encoding="utf-8") as out:
        out.write(f"invocation={count} pid={os.getpid()} ppid={os.getppid()} mode={a.mode}\n")
    print(f"lab-worker invocation={count} pid={os.getpid()} mode={a.mode}",flush=True)
    time.sleep(min(max(a.delay,0),2))
    if a.mode == "hold":
        time.sleep(5)
        return 0
    if a.mode == "fail":
        return 7
    if a.mode == "fail-until":
        return 7 if count < 3 else 0
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
