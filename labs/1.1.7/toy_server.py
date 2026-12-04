#!/usr/bin/env python3
"""Disposable localhost readiness/drain demonstration. Not PetClinic or a production server."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import signal
import threading
import time

class State:
    def __init__(self):
        self.lock=threading.Lock()
        self.ready=False
        self.dependency=True
        self.draining=False
        self.inflight=0
        self.events=[]
        self.drained=threading.Event()
    def mark(self,message):
        with self.lock:
            self.events.append((time.monotonic_ns(),message))
    def snapshot(self):
        with self.lock:return dict(ready=self.ready,dependency=self.dependency,draining=self.draining,inflight=self.inflight)
    def admit(self):
        with self.lock:
            if self.draining or not self.ready or not self.dependency:return False
            self.inflight+=1
            self.events.append((time.monotonic_ns(),"admitted"))
            return True
    def complete(self):
        with self.lock:
            self.inflight-=1
            self.events.append((time.monotonic_ns(),"completed"))
            if self.draining and self.inflight==0:self.drained.set()
    def drain(self):
        with self.lock:
            self.draining=True
            self.ready=False
            self.events.append((time.monotonic_ns(),"draining"))
            if self.inflight==0:self.drained.set()

def handler_factory(state:State):
    class Handler(BaseHTTPRequestHandler):
        protocol_version="HTTP/1.1"
        def log_message(self,*args):pass
        def answer(self,status,data):
            b=json.dumps(data).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(b)))
            self.send_header("Connection","close")
            self.end_headers()
            try:self.wfile.write(b)
            except (BrokenPipeError,ConnectionResetError):pass
        def do_GET(self):
            if self.path=="/live":
                self.answer(200,{"live":True});return
            if self.path=="/ready":
                x=state.snapshot()
                ok=x["ready"] and x["dependency"] and not x["draining"]
                self.answer(200 if ok else 503,{"ready":ok,**x});return
            if self.path=="/transaction":
                if not state.admit():
                    self.answer(503,{"accepted":False});return
                try:
                    time.sleep(.5)
                    self.answer(200,{"accepted":True,"completed":True})
                finally:state.complete()
                return
            self.answer(404,{"error":"unknown path"})
        def do_POST(self):
            if self.path not in ("/control/ready","/control/dependency","/control/drain"):
                self.answer(404,{"error":"unknown path"});return
            n=int(self.headers.get("Content-Length","0"))
            if n<0 or n>128:self.answer(400,{"error":"invalid body"});return
            try:body=json.loads(self.rfile.read(n) or b"{}")
            except ValueError:self.answer(400,{"error":"bad json"});return
            if self.path=="/control/drain":
                state.drain()
            else:
                value=body.get("value")
                if not isinstance(value,bool):self.answer(400,{"error":"boolean required"});return
                with state.lock:
                    if self.path=="/control/ready" and not state.draining:state.ready=value
                    if self.path=="/control/dependency":state.dependency=value
            self.answer(200,state.snapshot())
    return Handler

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--host",default="127.0.0.1")
    a.add_argument("--port",type=int,default=0)
    ns=a.parse_args()
    if ns.host!="127.0.0.1" or ns.port<0 or ns.port>65535:a.error("loopback only")
    state=State()
    server=ThreadingHTTPServer((ns.host,ns.port),handler_factory(state))
    server.daemon_threads=False
    server.timeout=0.12
    print(f"PORT={server.server_address[1]}",flush=True)
    def stop(_sig,_frame):
        state.drain()
    signal.signal(signal.SIGTERM,stop)
    signal.signal(signal.SIGINT,stop)
    try:
        deadline=None
        completed_at=None
        while True:
            server.handle_request()
            if state.draining:
                now=time.monotonic()
                if deadline is None:deadline=now+3
                if state.drained.is_set():
                    if completed_at is None:completed_at=now
                    # Keep rejecting newly arriving requests briefly after drain for observable admission closure.
                    if now-completed_at>=.35:break
                if now>=deadline:break
        print("DRAIN_RESULT="+("completed" if state.drained.is_set() else "deadline"),flush=True)
    finally:
        server.server_close()
if __name__=="__main__":main()
