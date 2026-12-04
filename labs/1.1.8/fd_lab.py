#!/usr/bin/env python3
"""Linux-only, owned-process FD evidence lab. No shared service, exhaustion or global kill."""
import json
import os
from pathlib import Path
import shutil
import socket
import stat
import subprocess
import sys
import tempfile

def emit(event, **values):
    item={"scenario":event,"pid":os.getpid(),**values}
    print(json.dumps(item,sort_keys=True),flush=True)
    return item

def fd_target(fd):
    return os.readlink(f"/proc/self/fd/{fd}")

def fd_info(fd):
    result={}
    for line in Path(f"/proc/self/fdinfo/{fd}").read_text().splitlines():
        key,sep,value=line.partition(":")
        if sep:result[key]=value.strip()
    return result

def scenario_dup(directory):
    file=Path(directory)/"eight-bytes.txt"
    file.write_bytes(b"ABCDEFGH")
    fd=os.open(file,os.O_RDONLY)
    alias=os.dup(fd)
    separate=os.open(file,os.O_RDONLY)
    try:
        assert fd!=alias!=separate
        assert fd_target(fd)==fd_target(alias)==fd_target(separate)
        assert os.read(fd,2)==b"AB"
        assert os.read(alias,2)==b"CD"
        pos_before=fd_info(alias)["pos"]
        assert pos_before=="4" and fd_info(fd)["pos"]=="4"
        assert fd_info(separate)["pos"]=="0"
        assert os.read(separate,2)==b"AB"
        os.close(fd);fd=-1
        assert os.read(alias,2)==b"EF"
        assert fd_info(alias)["pos"]=="6"
        assert fd_info(separate)["pos"]=="2"
        emit("dup",alias_fd=alias,independent_fd=separate,
             after_shared_read=pos_before,after_close_original=fd_info(alias)["pos"],
             independent_pos=fd_info(separate)["pos"],same_inode=True,
             interpretation="dup shares open-file description and offset; separate open does not")
    finally:
        if fd>=0:os.close(fd)
        os.close(alias);os.close(separate)

def scenario_fork(directory):
    f=Path(directory)/"fork-offset.txt"
    f.write_bytes(b"ABCDEFGH")
    fd=os.open(f,os.O_RDONLY)
    read_end,write_end=os.pipe()
    try:
        child=os.fork()
        if child==0:
            os.close(read_end)
            try:
                first=os.read(fd,2)
                message=json.dumps({"pid":os.getpid(),"fd":fd,"data":first.decode(),
                    "pos":fd_info(fd)["pos"]}).encode()
                os.write(write_end,message)
                os._exit(0)
            except BaseException:
                os._exit(7)
        os.close(write_end);write_end=-1
        message=os.read(read_end,2048)
        _,status=os.waitpid(child,0)
        assert os.WIFEXITED(status) and os.WEXITSTATUS(status)==0
        child_record=json.loads(message)
        assert child_record["data"]=="AB" and child_record["pos"]=="2"
        assert child_record["fd"]==fd and child_record["pid"]!=os.getpid()
        assert os.read(fd,2)==b"CD"
        assert fd_info(fd)["pos"]=="4"
        emit("fork",parent_pid=os.getpid(),child_pid=child,
             descriptor_number_in_both=fd,parent_next_bytes="CD",
             child_first_bytes=child_record["data"],shared_offset_after_parent="4",
             interpretation="fork creates a new FD table whose inherited entry points to the same open-file description")
    finally:
        os.close(fd);os.close(read_end)
        if write_end>=0:os.close(write_end)

def scenario_exec():
    r,w=os.pipe()
    try:
        assert not os.get_inheritable(w)
        command=[sys.executable,str(Path(__file__).resolve()),"--probe-fd",str(w)]
        def probe():
            cp=subprocess.run(command,close_fds=False,capture_output=True,text=True,timeout=6,check=True)
            return json.loads(cp.stdout.strip())
        closed=probe()
        assert not closed["open"]
        os.set_inheritable(w,True)
        opened=probe()
        assert opened["open"] and opened["fd"]==w
        assert opened["target"]==fd_target(w)
        emit("exec",fd=w,cloexec_closed=not closed["open"],explicitly_inheritable_open=opened["open"],
             target=opened["target"],
             interpretation="FD_CLOEXEC changes exec inheritance; spawning child does not guarantee accidental FD leakage")
    finally:
        os.close(r);os.close(w)

def scenario_pipe():
    r,w=os.pipe()
    alias=os.dup(r)
    try:
        target_r,target_w=fd_target(r),fd_target(w)
        assert target_r.startswith("pipe:[") and target_r==target_w==fd_target(alias)
        assert stat.S_ISFIFO(os.fstat(r).st_mode)
        assert os.write(w,b"HELLO")==5
        assert os.read(r,2)==b"HE"
        os.close(r);r=-1
        assert os.read(alias,3)==b"LLO"
        os.close(w);w=-1
        assert os.read(alias,1)==b""
        emit("pipe",shared_pipe_target=target_r,read_alias_fd=alias,
             after_close_write="EOF",interpretation="dup retains read endpoint; close after last writer causes EOF")
    finally:
        if r>=0:os.close(r)
        if w>=0:os.close(w)
        os.close(alias)

def scenario_socket():
    with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1",0))
        listener.listen(1)
        with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as client:
            client.settimeout(3)
            client.connect(listener.getsockname())
            accepted,_=listener.accept()
            with accepted:
                accepted.settimeout(3)
                targets=[fd_target(s.fileno()) for s in (listener,client,accepted)]
                assert all(t.startswith("socket:[") for t in targets)
                assert len(set(targets))==3
                client.sendall(b"A")
                assert accepted.recv(1)==b"A"
                client.sendall(b"B")
                assert accepted.recv(1)==b"B"
                emit("socket",listener_fd=listener.fileno(),client_fd=client.fileno(),
                     accepted_fd=accepted.fileno(),socket_targets=targets,
                     messages_on_one_accepted_fd=2,
                     interpretation="listener and accepted socket have separate descriptors; repeated operations need not create a new socket")
                
def scenario_proc(directory):
    p=Path(directory)/"observed.txt"
    p.write_text("observed")
    fd=os.open(p,os.O_RDONLY)
    try:
        details=fd_info(fd)
        assert fd_target(fd)==str(p)
        assert "pos" in details and "flags" in details and "ino" in details
        result={"fd":fd,"target_type":"owned-regular-file",
                "fdinfo_pos":details["pos"],"fdinfo_flags_octal":details["flags"],
                "fdinfo_mnt_id":details.get("mnt_id","unknown"),
                "fdinfo_inode":details["ino"],"proc_path":f"/proc/{os.getpid()}/fd/{fd}"}
        if shutil.which("lsof"):
            cp=subprocess.run(["lsof","-nP","-a","-p",str(os.getpid()),"-d",str(fd)],
                    capture_output=True,text=True,timeout=5,check=False)
            result["lsof_status"]="observed" if cp.returncode==0 and p.name in cp.stdout else "inconclusive"
        else:
            result["lsof_status"]="BLOCKED: optional lsof not installed"
        emit("proc",**result)
    finally:os.close(fd)

def main():
    if len(sys.argv)==3 and sys.argv[1]=="--probe-fd":
        fd=int(sys.argv[2])
        try:
            st=os.fstat(fd)
            emit("exec_probe",open=True,fd=fd,target=fd_target(fd),mode=st.st_mode)
        except OSError:
            emit("exec_probe",open=False,fd=fd)
        return
    if not sys.platform.startswith("linux") or not Path("/proc/self/fd").is_dir():
        print("BLOCKED: Linux procfs required",file=sys.stderr);raise SystemExit(2)
    with tempfile.TemporaryDirectory(prefix="academy-118-fd-") as work:
        for fn in (scenario_dup,scenario_fork):
            fn(work)
        scenario_exec()
        scenario_pipe()
        scenario_socket()
        scenario_proc(work)
    emit("cleanup",owned_tempdir_removed=True)

if __name__=="__main__":main()
