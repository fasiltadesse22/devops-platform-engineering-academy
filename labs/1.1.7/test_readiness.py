#!/usr/bin/env python3
"""Bounded real localhost HTTP readiness and graceful-drain integration observations."""
import concurrent.futures
import http.client
import json
import os
from pathlib import Path
import select
import signal
import subprocess
import sys
import time
import unittest
ROOT=Path(__file__).resolve().parent
SERVER=ROOT/"toy_server.py"

class LocalReadinessEvidence(unittest.TestCase):
    def call(self,method,path,body=None):
        conn=http.client.HTTPConnection("127.0.0.1",self.port,timeout=2)
        payload=json.dumps(body).encode() if body is not None else None
        try:
            conn.request(method,path,body=payload,headers={"Content-Type":"application/json"} if payload is not None else {})
            response=conn.getresponse()
            return response.status,json.loads(response.read())
        finally:conn.close()

    def setUp(self):
        self.proc=subprocess.Popen([sys.executable,"-u",str(SERVER)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,start_new_session=True)
        readable,_,_=select.select([self.proc.stdout],[],[],4)
        if not readable:
            self.terminate()
            self.fail("toy listener did not publish port")
        line=self.proc.stdout.readline().strip()
        self.assertTrue(line.startswith("PORT="),line)
        self.port=int(line.split("=",1)[1])
        self.events=[]
    def terminate(self):
        p=self.proc
        if p.poll() is None:
            p.send_signal(signal.SIGTERM)
            try:p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill();p.wait(timeout=3)
        if p.stdout:p.stdout.close()
        if p.stderr:p.stderr.close()
    def tearDown(self):
        self.terminate()

    def record(self,event,response):
        self.events.append(dict(event=event,elapsed_ns=time.monotonic_ns(),pid=self.proc.pid,status=response[0],body=response[1]))
        return response
    def test_pid_alive_does_not_prove_http_ready(self):
        self.assertIsNone(self.proc.poll())
        self.assertEqual(self.record("before-ready",self.call("GET","/ready"))[0],503)
        self.assertEqual(self.record("alive",self.call("GET","/live"))[0],200)
        self.record("enable-ready",self.call("POST","/control/ready",{"value":True}))
        self.assertEqual(self.record("after-ready",self.call("GET","/ready"))[0],200)
        self.assertIsNone(self.proc.poll())
        print("OBSERVED PID_ALIVE_UNREADY_THEN_READY pid="+str(self.proc.pid),flush=True)
    def test_dependency_failure_without_process_exit(self):
        self.call("POST","/control/ready",{"value":True})
        self.assertEqual(self.record("before",self.call("GET","/transaction"))[0],200)
        self.call("POST","/control/dependency",{"value":False})
        self.assertEqual(self.record("live-during-outage",self.call("GET","/live"))[0],200)
        self.assertEqual(self.record("readiness-during-outage",self.call("GET","/ready"))[0],503)
        self.assertEqual(self.record("transaction-during-outage",self.call("GET","/transaction"))[0],503)
        self.assertIsNone(self.proc.poll())
        self.call("POST","/control/dependency",{"value":True})
        self.assertEqual(self.call("GET","/ready")[0],200)
        print("OBSERVED DEPENDENCY_DOWN_PID_ALIVE",flush=True)
    def test_drain_rejects_new_work_and_finishes_admitted_request(self):
        self.call("POST","/control/ready",{"value":True})
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            task=pool.submit(self.call,"GET","/transaction")
            # Observe in-flight admission, not just an arbitrary sleep.
            deadline=time.monotonic()+2
            while True:
                _,status=self.call("GET","/ready")
                if status["inflight"]>0:break
                if time.monotonic()>deadline:self.fail("request was never admitted")
                time.sleep(.01)
            self.record("drain-request",self.call("POST","/control/drain",{}))
            self.assertEqual(self.record("new-work-denied",self.call("GET","/transaction"))[0],503)
            self.assertEqual(self.record("accepted-work-finished",task.result(timeout=2))[0],200)
        self.assertEqual(self.proc.wait(timeout=5),0)
        print("OBSERVED DRAIN_REJECTS_NEW_AND_FINISHES_EXISTING",flush=True)

if __name__=="__main__":
    unittest.main(verbosity=2)
