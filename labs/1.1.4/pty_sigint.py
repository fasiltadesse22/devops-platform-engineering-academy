#!/usr/bin/env python3
"""Disposable pseudo-terminal: never sends Ctrl-C to the user's terminal."""
import os, pty, signal, select, time
pid, master = pty.fork()
if pid == 0:
    signal.signal(signal.SIGINT, signal.SIG_DFL)
    print(f'pty-child pid={os.getpid()} pgrp={os.getpgrp()} sid={os.getsid(0)} ready=1', flush=True)
    time.sleep(3)
    os._exit(40)
output = b''
start = time.monotonic()
while b'ready=1' not in output and time.monotonic() - start < 1.5:
    ready, _, _ = select.select([master], [], [], .15)
    if ready:
        try: output += os.read(master, 2048)
        except OSError: break
if b'ready=1' not in output:
    os.kill(pid, signal.SIGKILL)
    os.waitpid(pid, 0)
    raise RuntimeError('PTY child not ready')
print(output.decode(errors='replace').strip())
os.write(master, b'\x03')
_, status = os.waitpid(pid, 0)
print(f'pty-ctrl-c child={pid} signaled={os.WIFSIGNALED(status)} signal={os.WTERMSIG(status) if os.WIFSIGNALED(status) else -1} exited={os.WIFEXITED(status)}')
os.close(master)
assert os.WIFSIGNALED(status) and os.WTERMSIG(status) == signal.SIGINT
