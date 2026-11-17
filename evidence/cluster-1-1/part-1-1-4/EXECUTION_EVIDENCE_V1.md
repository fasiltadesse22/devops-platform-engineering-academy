# Part 1.1.4 — Linux signal, termination and wait-status laboratory evidence V1

**Execution date:** 2026-11-17, 09:52:15 UTC. **Evidence class:** standalone Linux runtime verified, PetClinic **source-inspected only**. PID values and timestamps are incidental to this disposable run.

## Reproducibility and safety

- **Environment:** isolated Debian GNU/Linux 13, Linux 6.18.57 x86_64, GCC 14.2.0, Bash, Python 3, procps, Linux private pseudo-terminal. Effective sandbox privileges not assumed to match host or production. Compiler options: \`cc -std=c11 -Wall -Wextra -Werror -O0 -pthread\`.
- **Run:** \`bash labs/1.1.4/run-local.sh\`. The runner compiles to an owned \`mktemp\` directory, executes short bounded modes under \`timeout\`, creates only disposable child processes and its private PTY, and removes compiler artifacts at exit. Modes use owned child PIDs from \`fork()\`, \`pthread_kill()\` for a known worker and \`SIGKILL\` only as controlled escalation. A private PTY receives Ctrl-C; **the user's terminal does not**.
- **Files:** [C signal lab](../../../labs/1.1.4/signal_lab.c), [private PTY](../../../labs/1.1.4/pty_sigint.py), [shell launcher comparison](../../../labs/1.1.4/launchers.sh), [runner](../../../labs/1.1.4/run-local.sh).
- **Limitations:** no PetClinic/JVM runtime, no real gateway in-flight HTTP requests, no systemd/container graceful-stop test, no SIGKILL on D-state tasks, no production PID reuse race injection, no stable signal numbering guarantee outside this Linux x86_64 environment. The raw integer \`waitpid\` status is ABI-specific; status macros are the interpretation authority.
- **Source baseline:** academy \`97ba34404cef5bb970e01869f79b7024c2937cf2\`; PetClinic \`e8b747ab522721076cacb5cf688eb8a54ba8c5c9\`. PetClinic was not modified.

## Experiment A — Default versus handled SIGTERM

**Prediction.** Default \`SIGTERM\` terminates the child by signal; a handler can notify a normal loop, after which cleanup and a normal exit are possible but not guaranteed.

**Setup/execution.** Parent forks a disposable child, waits for a one-byte readiness handshake, calls \`kill(child,SIGTERM)\` and checks \`waitpid\` status. In the handled variant, \`sigaction\` installs a handler that **only sets a \`volatile sig_atomic_t\` flag**. Normal program code sees the flag, prints a cleanup marker and exits zero; unsafe formatting or allocation does not occur in the asynchronous handler.

~~~text
term-default target=592 request_signal=15 start_ms=209025.484
term-default child=592 waitpid=592 raw=0xf exited=0 code=-1 signaled=1 signal=15 stopped=0 stop_signal=-1 continued=0
term-default parent_observed_elapsed_ms=0.32

term-handled target=595 request_signal=15 start_ms=209027.385
term-handled child=595 handler_noticed=15 cleanup_in_main=yes
term-handled child=595 waitpid=595 raw=0x0 exited=1 code=0 signaled=0 signal=-1 stopped=0 stop_signal=-1 continued=0
term-handled parent_observed_elapsed_ms=10.52
~~~

**Observation:** default case was signal-terminated, handled case exited normally after a marker; approximately 10.5 ms wall includes the lab's polling interval. **Interpretation:** handler notification and cleanup path are distinct from signal delivery and termination. **Alternative/negative case:** handler can be installed yet never complete cleanup; print marker only proves this toy control flow, not durable resource cleanup. **Verification:** C checks \`WIFSIGNALED/WTERMSIG\` versus \`WIFEXITED/WEXITSTATUS\`. **Engineering consequence:** distinguish shutdown-request acceptance from actual exit and committed cleanup.

## Experiment B — Explicit SIGINT and private controlling-terminal Ctrl-C

**Prediction:** explicit \`kill(child,SIGINT)\` targets the child process. A Ctrl-C control character sent to a *private* PTY with terminal ISIG semantics generates SIGINT to its foreground process group; this is not equivalent to signaling an arbitrary PID.

~~~text
int-targeted target=598 request_signal=2 start_ms=209039.616
int-targeted child=598 waitpid=598 raw=0x2 exited=0 code=-1 signaled=1 signal=2 stopped=0 stop_signal=-1 continued=0
int-targeted parent_observed_elapsed_ms=0.38
pty-child pid=629 pgrp=629 sid=629 ready=1
pty-ctrl-c child=629 signaled=True signal=2 exited=False
~~~

**Interpretation:** both cases ended via SIGINT, but their **generation paths differ**. The PTY subprocess owns a dedicated session and controlling terminal; bytes are written to the private PTY master, not the user's terminal. **Negative case:** input mode/configuration or a different foreground group can change terminal control behavior. **Verification:** Python \`os.waitpid\` checks \`os.WIFSIGNALED\` and \`SIGINT\`; C checks \`waitpid\`. **Operational consequence:** distinguish terminal job-control interruption from a service-manager targeted signal.

## Experiment C — Deadline escalation from ignored TERM to KILL

**Prediction:** a child ignoring SIGTERM remains alive after a 160 ms deadline, then can be terminated with SIGKILL; the cleanup handler is not executed.

~~~text
escalate target=601 request_signal=15 start_ms=209042.005
escalate after_deadline_waitpid=0 (0 means still alive)
escalate child=601 waitpid=601 raw=0x9 exited=0 code=-1 signaled=1 signal=9 stopped=0 stop_signal=-1 continued=0
escalate parent_observed_elapsed_ms=160.43
~~~

**Interpretation:** \`kill(SIGTERM)\` success was not exit proof. \`waitpid(WNOHANG)==0\` confirmed no reported child exit at that check; escalation caused signal termination 9. **Negative case:** kernel uninterruptible state may delay observable exit; this lab did not create D-state waits. **Verification:** exact owned child PID and \`WIFSIGNALED/WTERMSIG\` assertions; no production PID or process group was targeted. **Staff consequence:** escalation policy needs deadline, identity protection, blast-radius assessment and cleanup failure visibility.

## Experiment D — Signal masks, pending sets and a native pthread target

**Prediction:** a blocked SIGUSR1 becomes pending and can be consumed via \`sigwait\`; an inherited blocked SIGUSR2 can be delivered specifically to a known pthread with \`pthread_kill\` and synchronously accepted by that worker.

~~~text
process-mask pid=603 SIGUSR1_pending=1
process-mask sigwait_accepted=10 pending_removed=yes
thread-mask target_thread=139835087144640 sigwait_code=0 accepted=12
~~~

**Interpretation:** pending ≠ ignored; synchronous acceptance occurs in the known worker. Signal numbers 10 and 12 are **platform-specific samples**. \`pthread_self()\` is a POSIX thread handle representation here, not the native Linux TID. **Negative case:** leaving an asynchronous signal unblocked in the wrong thread can change delivery eligibility. **Verification:** \`sigpending\`, \`sigwait\`, \`pthread_join\` and exit-code assertions. **Boundary:** this is not a live JVM's thread mask or Netty event-loop observation.

## Experiment E — Interrupted read and SA_RESTART

**Prediction:** a blocking pipe read interrupted by a handled SIGUSR1 can fail with \`EINTR\` when restart is not requested; with \`SA_RESTART\`, a suitable blocking read may continue and return data once the parent writes a byte.

~~~text
eintr child=607 read_return=-1 errno=4 handler_seen=10 byte=?
eintr child=607 waitpid=607 raw=0x0 exited=1 code=0 signaled=0 signal=-1 stopped=0 stop_signal=-1 continued=0
restart child=610 read_return=1 errno=0 handler_seen=10 byte=x
restart child=610 waitpid=610 raw=0x0 exited=1 code=0 signaled=0 signal=-1 stopped=0 stop_signal=-1 continued=0
~~~

**Interpretation:** \`EINTR=4\` was observed in this Linux environment without \`SA_RESTART\`. With restart enabled the same type of read returned one byte. **Important negative case:** not every syscall is restartable, and even \`SA_RESTART\` does not universally prevent EINTR. The writer FD was deliberately kept open through the nonrestart wait; closing it prematurely would yield EOF and invalidate this experiment. **Verification:** child validates flag + return/error; parent validates normal exit. **Consequence:** handle EINTR intentionally, do not blindly retry every state-changing operation.

## Experiment F — Parent-observed termination, exit, stop and continuation

**Prediction:** a parent can distinguish normal exit, nonzero exit, signal termination, and a stopped child via \`waitpid\` status macros. A stopped child can later continue and exit.

~~~text
exit-zero child=613 waitpid=613 raw=0x0 exited=1 code=0 signaled=0 signal=-1 stopped=0 stop_signal=-1 continued=0
exit-seven child=614 waitpid=614 raw=0x700 exited=1 code=7 signaled=0 signal=-1 stopped=0 stop_signal=-1 continued=0
exit-term child=615 waitpid=615 raw=0xf exited=0 code=-1 signaled=1 signal=15 stopped=0 stop_signal=-1 continued=0
exit-kill child=616 waitpid=616 raw=0x9 exited=0 code=-1 signaled=1 signal=9 stopped=0 stop_signal=-1 continued=0
exit-stop child=617 waitpid=617 raw=0x137f exited=0 code=-1 signaled=0 signal=-1 stopped=1 stop_signal=19 continued=0
exit-resume child=617 waitpid=617 raw=0x0 exited=1 code=0 signaled=0 signal=-1 stopped=0 stop_signal=-1 continued=0
~~~

**Interpretation:** \`WIFEXITED\` and \`WIFSIGNALED\` distinguish mechanisms; the raw \`0x700\` is not shell code 1792. \`WIFSTOPPED\` reports a state change rather than terminal process exit. **Negative case:** shell exit status 137 or 143 by itself cannot establish OOM, graceful shutdown, sender identity or whether a script explicitly chose that integer. **Verification:** C assertions for all 5 scenarios. **Operational consequence:** use parent wait outcomes and supervisor/kernel audit/context evidence before diagnosing root cause.

## Experiment G — Shell wrapper and exec process ownership

**Prediction:** a shell explicitly waiting on a background child retains its own PID while the child has a separate PID; an \`exec sleep\` replaces the shell executable image within its existing PID.

~~~text
=== shell wrapper waits for child ===
wrapper-shell pid=632 child=634
    PID    PPID    PGID COMMAND
    632     631     630 bash
    634     632     630 sleep
=== shell exec replaces wrapper image ===
exec-wrapper-before pid=636
exec-wrapper-after same_pid=636 executable_comm=sleep
=== all bounded signal labs passed ===
~~~

**Interpretation:** launched topology determines the process that owns the executable and which descendant a wrapper must manage. The shell sample and \`/proc/<pid>/comm\` show the expected paths for this run. **Negative case:** shell optimization, PID namespaces, race with exit, and process supervisor choices may differ; launcher command strings alone do not prove who received a stop signal. **Verification:** wrapper waits; the exec variant checks that the executable name is \`sleep\` for the same PID. **Architecture trade-off:** wrappers can own cleanup and signal forwarding but must implement it; \`exec\` simplifies task identity when no wrapper postprocessing is needed.

## Boundaries, follow-up and CI status

PetClinic's Dockerfile uses the exec-form \`ENTRYPOINT ["java","org.springframework.boot.loader.launch.JarLauncher"]\` (source-inspected); the API Gateway POM uses Java 17, Spring Boot 4.0.1. The actual container wasn't started, so no claim about live shutdown hooks, grace timeouts or in-flight HTTP draining is justified. No physical cleanup or datastore durability was measured.

[GitHub Actions run 44061451785](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44061451785) independently recompiled and executed the **committed** bounded signal suite successfully on Ubuntu Linux as part of the complete V0.8 quality gate. The exact sample PIDs, timestamps and waits above are from the earlier isolated Debian run, not from the GitHub runner. Production build, lint, curriculum tests and desktop Chromium checks also passed. This does **not** establish real PetClinic JVM shutdown behavior or application request draining. Human learner mastery is not assessed.

**Next experiment boundary:** Part 1.1.5 handles PID 1, orphan/zombie reaping and child-lifecycle management in detail. This part intentionally avoids turning a signal lab into a supervision experiment.
