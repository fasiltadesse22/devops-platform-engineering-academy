#!/usr/bin/env python3
"""Bounded real Linux experiment tests; no synthetic claim of JVM behavior."""
import json
from pathlib import Path
import subprocess
import sys
import unittest
LAB=Path(__file__).resolve().parent/"fd_lab.py"

class FDOwnershipTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        proc=subprocess.run([sys.executable,str(LAB)],capture_output=True,text=True,timeout=20,check=False)
        if proc.returncode!=0:raise AssertionError(f"fd_lab failed: {proc.returncode}\n{proc.stdout}\n{proc.stderr}")
        cls.rows={r["scenario"]:r for r in map(json.loads,proc.stdout.splitlines())}
        print(proc.stdout,flush=True)
    def test_dup_shared_description_and_independent_open(self):
        row=self.rows["dup"]
        self.assertEqual(row["after_shared_read"],"4")
        self.assertEqual(row["after_close_original"],"6")
        self.assertEqual(row["independent_pos"],"2")
    def test_fork_shared_offset_distinct_process_tables(self):
        x=self.rows["fork"]
        self.assertNotEqual(x["parent_pid"],x["child_pid"])
        self.assertEqual(x["parent_next_bytes"],"CD")
        self.assertEqual(x["shared_offset_after_parent"],"4")
    def test_cloexec_and_explicit_exec_inheritance(self):
        x=self.rows["exec"]
        self.assertTrue(x["cloexec_closed"])
        self.assertTrue(x["explicitly_inheritable_open"])
    def test_pipe_lifetime_and_eof(self):
        self.assertEqual(self.rows["pipe"]["after_close_write"],"EOF")
    def test_socket_listener_vs_accepted_and_multiple_operations(self):
        self.assertEqual(len(set(self.rows["socket"]["socket_targets"])),3)
        self.assertEqual(self.rows["socket"]["messages_on_one_accepted_fd"],2)
    def test_proc_fdinfo_and_cleanup(self):
        p=self.rows["proc"]
        for key in ("fdinfo_pos","fdinfo_flags_octal","fdinfo_inode","lsof_status"):
            self.assertIn(key,p)
        self.assertTrue(self.rows["cleanup"]["owned_tempdir_removed"])

if __name__=="__main__":unittest.main(verbosity=2)
