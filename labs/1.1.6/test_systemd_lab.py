#!/usr/bin/env python3
"""Offline-only controls. Never claim systemd restart evidence based on this test."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
ROOT = Path(__file__).resolve().parent
WORKER = ROOT / "lab_worker.py"

class SystemdLabContracts(unittest.TestCase):
    def test_clean_and_failed_process_exit_codes(self):
        with tempfile.TemporaryDirectory(prefix="systemd116-test-") as d:
            marker = str(Path(d)/"events.log")
            outcomes=[]
            for mode in ("ok","fail","fail-until","fail-until","fail-until"):
                proc=subprocess.run([sys.executable,str(WORKER),"--mode",mode,"--marker",marker,"--delay","0"],capture_output=True,text=True,timeout=4,check=False)
                outcomes.append(proc.returncode)
                self.assertIn("lab-worker invocation=",proc.stdout)
            self.assertEqual(outcomes,[0,7,7,7,0])
            self.assertEqual(len(Path(marker).read_text().splitlines()),5)

    def test_runner_limits_scope(self):
        script = (ROOT/"run-local.sh").read_text()
        self.assertIn('RUN_SYSTEMD_LAB',script)
        self.assertIn('systemctl --user',script)
        self.assertIn('systemd-run --user',script)
        self.assertIn('Restart=on-failure',script)
        self.assertIn('StartLimitBurst=3',script)
        self.assertIn('trap cleanup EXIT',script)
        for unsafe in ("sudo ","pkill ","killall ","docker compose down","systemctl stop "):
            self.assertNotIn(unsafe,script)

if __name__ == "__main__":
    unittest.main()
