# Part 1.1.4 — Signals, Termination and Observable Exit Outcomes

> **Cluster 1.1 · Chapter C02 · Academy V0.8 · Authoritative Part 1.1.4.** Prerequisites: Parts 1.1.1–1.1.3. **Evidence:** safe standalone Linux C, Python private-PTY and shell labs were actually executed in an isolated Linux environment on 2026-11-17. PetClinic remains source-inspected at \`e8b747ab522721076cacb5cf688eb8a54ba8c5c9\`; its gateway **was not launched or shutdown-tested**. Illustrative timelines are not captured production telemetry. Full [evidence and source](../../../evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md) are separate from the manuscript. An authored lesson is not proof of human mastery.

## 1. A termination request is not an exit

At 14:02 a deployment controller requests that a gateway stop. Its process is still visible at 14:03. An operator sends SIGKILL, waits, and sees an exit status reported as 137. The incident note reads: “OOM killed the JVM, so cleanup did not run.”

That conclusion is unjustified. Nothing in that record alone proves **OOM**, why a termination signal was sent, which task received it, or whether the process completed any application cleanup. The operator could have caused exit by sending SIGKILL after a timed-out graceful shutdown. A shell program could even call \`exit(137)\`, producing the same *shell-visible integer* through a different kernel outcome.

**Engineering question:** How do you reconstruct the causal chain from the initial signal-generation event to the final parent-observed exit, and distinguish notification, delivery, signal disposition, cleanup and actual termination?

~~~text
Operator / terminal / kernel / supervisor
                 │ produces SIGTERM
                 ▼
        choose target and validate permission
                 │
                 ▼
      pending or eligible for delivery
                 │
           signal disposition
          ╱        │         ╲
       default   handler     ignored
          │         │           │
      terminate   app may       no TERM-driven exit
                  request
                  cleanup
                     │
             normal exit? timeout?
                   ╱       ╲
                 yes       no → targeted escalation
                   │               │
                   └─────┬─────────┘
                         ▼
            parent wait / supervisor evidence
~~~

The graph is a **teaching model**, not a literal kernel pipeline. Signals generated synchronously by hardware faults, ignored signals, already-pending standard signals, and default stop/continue behavior have nuances. Delivery need not happen immediately after \`kill()\` succeeds.

**Exit criterion:** predict the signal target, interpret disposition and masks, write an async-signal-safe handler, distinguish two launch topologies, capture a real \`waitpid\` status, and argue an incident conclusion with a safe falsifying probe.

## 2. Inherited execution and identity: who is being signaled?

Part 1.1.1 established **program execution**; Part 1.1.2 established kernel task, TGID, TID, PPID, process group and PID reuse; Part 1.1.3 distinguished running, runnable and waiting states. All three are required.

A signal targets an existing process or thread execution context. It does **not** identify an application deployment, JVM class, HTTP request, Spring component, or Kubernetes pod by itself. Calling a Java process \`gateway\` is a naming convention at a different layer.

| Identity | Why it matters for signal diagnosis |
|---|---|
| Process PID / thread group TGID | Common target for \`kill(pid, SIGTERM)\`; may have many native threads |
| Native Linux TID | Needed to interpret thread masks, thread-specific signals and which task handled a signal |
| PGID / SID | Terminal job-control and group-directed signal scope |
| PPID | Parent often observes exit and may supervise/reap; parent identity can change |
| PID namespace | Same numeric PID may refer to different tasks from different observers |
| Starttime / pidfd | Helps avoid stale PID reuse assumptions and races |

**Misconception:** “We sent SIGTERM to PID 100, so every descendant and all client requests are immediately terminated.” False. A positive PID passed to \`kill\` specifies the process target; descendants are not automatically signaled. Group-oriented and supervisor-directed policies must be analyzed separately.

## 3. Signal generation versus delivery

**Generation** means an event produced a signal for a target: an explicit \`kill()\`, a terminal event, a timer, a kernel exception or another permitted mechanism. **Delivery** is the point where the kernel acts on that signal for the receiving execution context, applying its disposition or arranging a handler.

~~~text
T0: sender calls kill(target, SIGTERM)
T1: kernel validates target and permissions; generation succeeds
T2: target may have SIGTERM blocked (pending) or may be running elsewhere
T3: signal becomes eligible and is delivered to an appropriate thread
T4: default termination OR application handler OR ignored disposition
T5: cleanup may be attempted
T6: process exits; parent can observe terminal status
~~~

These events can be close together or separated by substantial delay; a successful \`kill\` return from T1 means the request was accepted for its current target, **not that T3–T6 occurred**.

A signal generated for a process is not always the same as one generated for a particular thread. For synchronous faults such as an invalid memory access causing SIGSEGV, the fault is tied to an executing thread and may not sensibly be redirected to another worker. For process-directed \`kill\`, Linux can choose an eligible native thread; delivery masks matter.

**Operational consequence:** log request time, target identity, target start time/namespace, sender or supervisor evidence when available, observed termination time and wait outcome as *separate fields*.

## 4. Disposition: default action, handler and ignored signal

Each signal has a **disposition** associated with the process: an installed action or the system-defined default. Many signals' default actions terminate; others stop, continue or are ignored. A user handler can alter behavior for catchable signals. Ignored signals do not deliver a user handler, and a blocked signal is not the same as ignored.

| Disposition | Typical result | What does not follow |
|---|---|---|
| Default terminate | Task group is terminated under default signal semantics | Any successful app cleanup |
| Default terminate + possible core dump | Abnormal exit with potential diagnostic artifact subject to configuration | That core dump was actually saved or readable |
| Default stop | Task execution suspended | That it exited or must be restarted |
| Default continue | Task resumes after stop | That it is healthy or ready |
| Default ignore | Signal causes no ordinary termination action | Signal was never generated |
| Custom handler | User code runs on an eligible thread | Handler completed business cleanup successfully |
| Explicit ignore | Signal is discarded/ignored under applicable rules | The process is permanently immune to every signal |

**SIGKILL and SIGSTOP cannot be caught, ignored or blocked.** That constrains policy: you can prevent your own handler from running by force-killing a process, but you cannot force a stuck task to complete cleanup.

**Negative case:** a catchable signal can have an installed handler whose own control flow fails, deadlocks outside the handler, or never returns to a cleanup path. “Handler installed” is an implementation fact, not a postcondition that the service shut down gracefully.

## 5. Common signals: meaning is not a universal application policy

| Signal | Kernel-facing/default role | Engineering interpretation |
|---|---|---|
| \`SIGTERM\` | Catchable termination request, default terminate | A customary opportunity for graceful shutdown, not a guarantee |
| \`SIGINT\` | Catchable interrupt, commonly from terminal Ctrl-C, default terminate | A foreground process group may receive it through terminal job control |
| \`SIGKILL\` | Uncatchable, unblockable forced termination | No user-space handler/shutdown hook; exit observation may wait on kernel state |
| \`SIGSTOP\` | Uncatchable/unblockable stop | Process is stopped, not necessarily exited |
| \`SIGCONT\` | Continue a stopped task; handler possible | Not proof that pending requests resumed correctly |
| \`SIGHUP\` | Historically terminal hangup; default terminate | Reload-on-HUP is an **application convention**, not a universal kernel contract |
| \`SIGCHLD\` | Child state notification; default ignore in common descriptions, with special wait semantics | Parent should use wait APIs to establish actual child status |
| \`SIGPIPE\` | Broken pipe / writing to pipe/socket without reader; default terminate | Libraries may ignore or convert it to \`EPIPE\`; inspect application behavior |
| \`SIGSEGV\` | Typically synchronous memory-fault signal; default terminate/core | Not interchangeable with external shutdown request |

Numeric signal values are **not portable contracts** across architectures and platforms. In our Linux x86_64 lab: SIGINT 2, SIGKILL 9, SIGUSR1 10, SIGUSR2 12, SIGTERM 15, SIGSTOP 19. Use named constants in source and avoid hard-coding numeric literals into generic runbooks.

**Misconception:** “Sending SIGHUP reloads Spring configuration.” No kernel guarantee says so; prove the application's SIGHUP disposition and config-refresh semantics first. That is especially relevant with PetClinic's external Spring Cloud Config dependency.

## 6. Standard signals, realtime signals and coalescing

Traditional/standard Linux signals generally behave as **pending signal types**, not an unbounded FIFO of identical notifications. If the same standard signal is generated repeatedly while already pending, multiple instances ordinarily **do not queue as independent deliveries**. This makes a signal unsuitable for faithfully counting high-volume events.

Linux realtime signals (in a kernel- and libc-defined range) support queueing and ordering rules, and may carry accompanying data with suitable sending APIs. Their limits and eligibility rules matter. Do not infer that all SIGTERM requests are counted or that a burst of duplicate SIGUSR1 signals will call a handler once per sender.

~~~text
Standard SIGUSR1 masked:
   send SIGUSR1 → pending=1
   send SIGUSR1 → pending still indicates SIGUSR1
   unblock/consume → ordinarily one delivery/acceptance

Realtime signals: can retain multiple queued instances subject to limits
~~~

**Why this matters operationally:** using repeated signals as a durable command queue is unsound. A robust shutdown protocol should use a clear state machine, idempotent cleanup and stable supervisor ownership rather than assuming every signal carries a distinct requested action.

**Boundary:** high-volume IPC, eventfd, signalfd and exact realtime queue limits are more advanced Linux primitives. This part establishes the correctness distinction without building a realtime message bus.

## 7. Signal masks: blocked is not ignored

Each native thread has a **signal mask** identifying which blockable signals it currently blocks. Process-wide signal dispositions and per-thread masks are different layers.

Use **`pthread_sigmask()`** in multithreaded POSIX programs to establish and inspect the calling native thread's mask. A traditional single-threaded program can use **`sigprocmask()`**; the effects of `sigprocmask()` in a multithreaded process are not the portable way to coordinate masks. A safe synchronous handling design blocks the desired signal in the initial thread **before creating workers** (so they inherit the mask), then uses `sigwait()` or another documented synchronous acceptance interface in a designated receiver. The signal disposition remains process-wide, while each thread independently owns its mask.

An arriving blocked signal can remain **pending** until delivery becomes eligible or it is accepted synchronously. A signal disposition of ignore, by contrast, can cause a signal to be discarded rather than held for later delivery. Standard signals normally coalesce while pending.

~~~text
TID 2000: blocks SIGUSR1 ──────────────────────────────┐
sender:                kill(TGID, SIGUSR1)              │
process-pending:       SIGUSR1 (if all eligible threads blocked)
TID 2000: later unblocks or calls sigwait ────────────┘
                                        ▼
                               handler/default/accept
~~~

**Important qualification:** a process-directed signal can be delivered to *any eligible unblocked thread*. Blocking it in one worker does **not** mean the process as a whole must hold it pending. To enforce synchronous acceptance reliably, establish the intended masks in all relevant threads before creation/startup and select the appropriate waiting thread.

**Inheritance:** a child created with \`fork()\` inherits a copy of the calling thread's signal mask, and a signal mask is preserved across \`execve()\`; caught dispositions typically reset on exec while ignored dispositions generally remain ignored. These are program-launch correctness considerations, not just debugging trivia.

## 8. Process-directed versus thread-directed delivery

A \`kill(pid, SIGTERM)\` request is ordinarily **process-directed**. A \`pthread_kill(thread, sig)\` request targets a specified POSIX thread in the caller's process; Linux may implement this using native thread-specific signaling. \`tgkill(tgid,tid,sig)\` is a Linux-specific interface explicitly identifying thread group and thread.

~~~text
Process/TGID 810
 ├─ Linux TID 810: SIGUSR1 blocked
 ├─ Linux TID 811: SIGUSR1 unblocked
 └─ Linux TID 812: SIGUSR1 unblocked

kill(810, SIGUSR1) ─→ process-directed:
                       811 OR 812 may be chosen (not deterministic)
pthread_kill(worker_812, SIGUSR1) ─→ thread-directed:
                       eligible only for TID 812
~~~

**Negative case:** the user-space \`pthread_t\` is an opaque thread handle, not necessarily the decimal \`gettid()\` value or Java \`Thread.getId()\`. Treat the lab's printed pthread handle as a program-specific representation.

**Correctness trap:** a signal whose default action is process-wide termination can end the *entire process*, even if generation was thread-directed. Targeting one thread for a fatal default signal does not mean only that one thread disappears while other JVM workers survive.

For JVMs, do not equate per-thread signal delivery with application shutdown hooks running in that same native thread. Runtime-managed shutdown transitions have their own coordination.

## 9. kill(), raise(), pthread_kill(), process groups and scope

Know the targeting form before using a shell command.

- \`kill(pid>0, sig)\`: target the specified process ID (within the caller's PID namespace and permission rules).
- \`kill(0, sig)\`: target the sending process's **process group**, not just the sender.
- \`kill(-pgid, sig)\`: target a specific process group under documented rules.
- \`kill(-1, sig)\`: potentially very broad target selection; **never use in a teaching/production cleanup script**.
- \`raise(sig)\`: raise a signal for the calling thread (per modern POSIX/Linux libc semantics).
- \`pthread_kill(thread,sig)\`: target a specified POSIX thread belonging to the process.
- \`pidfd_send_signal\`: on supporting Linux kernels, target a process via a PID file descriptor rather than a stale numeric PID lookup.

**Permissions:** \`EPERM\` means permission checks denied signaling at least the relevant target; \`ESRCH\` can mean no suitable target exists in the observer's namespace at that moment, including a raced exit. Linux permission checks depend on credentials, capabilities and signal-specific rules.

**Never assume:** a CLI \`kill\` invocation sends SIGKILL by default—on common shells, \`kill PID\` ordinarily requests **SIGTERM**, despite the command name.

**Group blast radius:** terminal-generated Ctrl-C normally acts on a foreground **process group**, whereas an explicit \`kill(specific_pid, SIGINT)\` targets a process. Group and descendant-tree relationships are not the same. A group may contain a pipeline with several different PPIDs.

## 10. PID reuse and why kill(pid,0) is not enough

\`kill(pid,0)\` performs existence/permission checks without sending a signal; it can be useful for a quick probe, but it **does not give a stable handle to the original execution instance**.

~~~text
T1: observer reads PID 420, starttime S1
T2: process 420 exits, PID freed
T3: unrelated process obtains PID 420, starttime S2
T4: observer sends SIGTERM to numeric PID 420
    → potentially signals the wrong process
~~~

Inspect PID, boot identity, namespace and starttime to correlate observations; the read-then-kill sequence can still race. Where supported and permitted, a **pidfd** or trustworthy supervisor-managed process handle can retain stronger identity between validation and action. A proper pidfd workflow still requires permissions and can report an already-exited task; it is not a universal replacement for the supervisor's lifecycle contract.

**Operational rule:** when terminating a real service, prefer the responsible supervisor or container/orchestrator API with explicit workload identity; do not paste an old PID into \`kill -9\` without checking what it now identifies.

**Lab safety:** our test sender obtained every target from its own \`fork()\` or \`pthread_create()\`; it never selected a user process by guessing a PID.

## 11. Installing a handler safely with sigaction()

\`sigaction()\` installs the process's desired action for a catchable signal. Its \`sa_handler\`, \`sa_mask\` and \`sa_flags\` determine callback, temporarily blocked signals during handling, and special behavior. \`SA_SIGINFO\` selects a richer callback form; \`SA_RESTART\` can cause some interrupted blocking interfaces to restart.

~~~c
static volatile sig_atomic_t shutdown_requested = 0;

static void term_notice(int signal_number) {
    shutdown_requested = signal_number;  // minimal async-signal-safe notification
}

int main(void) {
    struct sigaction sa = {0};
    sa.sa_handler = term_notice;
    sigemptyset(&sa.sa_mask);
    if (sigaction(SIGTERM, &sa, NULL) == -1) return 1;

    while (!shutdown_requested) {
        // Real work or safe wait; avoid check-then-pause race
    }
    // Normal execution context: stop accepting new work,
    // finish bounded cleanup, flush owned state and exit.
}
~~~

This is **illustrative**, not a production-ready busy-loop design. A real loop should avoid consuming CPU while polling and avoid a check-then-\`pause()\` race using appropriate signal-mask/wait techniques, or a file-descriptor/synchronization mechanism. The committed lab uses bounded polling after a minimal signal handler and observes cleanup in normal program context.

### Async-signal-safety

Inside an asynchronous signal handler, operations such as **\`printf\`, \`malloc\`, most mutex operations, arbitrary C++/Java runtime code and logging libraries** cannot generally be assumed safe. A handler can interrupt a thread while that same library holds internal state; reentering it may deadlock or corrupt data.

Safe patterns include:

- Set a \`volatile sig_atomic_t\` notification for simple single-thread coordination.
- Use specifically documented async-signal-safe operations such as \`write()\` to a prearranged pipe, with correct error/overflow handling.
- Block signals in worker threads and use **\`sigwait()\`** in a designated synchronous receiver.
- Coordinate shutdown through the application's ordinary event loop or main control path, not a complex asynchronous callback.

**Important:** \`volatile sig_atomic_t\` is not a generic cross-thread concurrency protocol. For multithreaded programs, use correctly designed synchronization, masks and a dedicated signal-wait thread; do not treat a signal handler as a portable Java executor.

## 12. Handler execution, reentrancy, and SIGTERM cleanup

An ordinary application may use signal handling to request shutdown: stop admission of new work, wait for in-flight tasks within a deadline, release locks, flush buffered state, close sockets and report completion. That is a **business/application lifecycle protocol**, not an automatic consequence of SIGTERM.

~~~text
SIGTERM generated
    ↓
handler notices signal (in some eligible native thread)
    ↓
normal control loop marks shutdown requested
    ↓
application stops accepting new work
    ↓
may finish in-flight work, flush state, close resources
    ↓
returns from main / exit / runtime shutdown
    ↓
parent observes status
~~~

The failure modes are equally important: a handler may be blocked, user code may fail to observe the flag, cleanup can deadlock on a lock, downstream calls may hang, a deadline may expire, or the sender may escalate. An observed cleanup *log line* only establishes that the code reached a logging point, not that every write was durable or every request completed.

**Verified lab:** default SIGTERM produced \`WIFSIGNALED\` with signal 15. With a handler that only set a flag and normal loop cleanup marker, the child exited zero after about 10.52 ms in that sample. It did not prove gateway graceful shutdown.

## 13. Interrupted system calls: EINTR and SA_RESTART

Signals may be delivered while a thread waits inside a blocking system call. When a catchable handler executes, a blocking syscall might return early with \`errno=EINTR\`; some interfaces may be automatically restarted under conditions such as \`SA_RESTART\`. The exact behavior varies by syscall, descriptor, kernel and libc details.

~~~text
Child: read(empty_pipe) → waits
Parent: sends SIGUSR1
Kernel: invokes installed handler
Case A: no SA_RESTART → read returns -1 / EINTR (for this Linux pipe test)
Case B: SA_RESTART    → read continues to wait; parent writes 'x'
                         read returns 1 byte
~~~

**Actual bounded results:**

~~~text
eintr child=607 read_return=-1 errno=4 handler_seen=10 byte=?
restart child=610 read_return=1 errno=0 handler_seen=10 byte=x
~~~

The lab preserved the pipe writer until the read outcome was observed; closing the last writer beforehand would produce **EOF** rather than a valid EINTR example.

**Negative case:** \`SA_RESTART\` does not restart every blocking API, and an EINTR retry may be unsafe if the operation partly committed side effects before interruption. Always read the relevant syscall contract and application idempotency rules before wrapping it in an unconditional retry.

**Operational consequence:** a signal can alter an in-progress I/O path without causing process termination. This matters for service shutdown when network operations are pending.

## 14. SIGINT and terminal-generated signals

Ctrl-C is not a magic “kill this PID” command. In a conventional interactive terminal with signal-generating input mode enabled, the terminal driver interprets the configured interrupt character and generates **SIGINT for the terminal's foreground process group**.

A pipeline may contain several child processes in one foreground group even if none is the immediate parent of another. Terminal job-control groups and Linux PPID ancestry are separate dimensions.

Our lab compares:

1. Explicit \`kill(owned_child,SIGINT)\`: one process-directed signal to a known disposable child.
2. Writing Ctrl-C to a **private pseudo-terminal** whose foreground process group contains a disposable child session. The PTY is not the user's real terminal.

~~~text
int-targeted target=598 request_signal=2
int-targeted ... signaled=1 signal=2

pty-child pid=629 pgrp=629 sid=629 ready=1
pty-ctrl-c child=629 signaled=True signal=2 exited=False
~~~

**Interpretation:** the child was signal-terminated in both cases, but the **generation and target-selection mechanisms differ**. Foreground group identity and terminal mode matter. A headless systemd service may have no controlling terminal and will not naturally receive Ctrl-C from an operator's shell.

**Negative case:** pressing Ctrl-C in a client terminal does not universally signal a remote service behind an HTTP request; it might interrupt only the local client process.

## 15. SIGKILL, SIGSTOP, SIGCONT: forced action is not clean completion

SIGKILL is uncatchable and unblockable. It prevents further user-space cleanup once termination is effected; it does not invoke C cleanup callbacks, Java shutdown hooks or Spring application-context shutdown hooks. SIGSTOP similarly cannot be intercepted to decide whether the stop is convenient. SIGCONT can permit a stopped process to resume; that does not certify application health.

**Subtlety:** a target in an uninterruptible kernel wait may not complete its exit immediately after SIGKILL is generated. You must distinguish *successful signal issuance* from *observed terminal status*. The exact timing depends on kernel wait behavior and task scheduling. Do not generalize “SIGKILL immediately destroys every target” or imply a process stuck in D is necessarily permanently unkillable.

**Lab boundary:** \`D\` was not induced. A disposable child explicitly ignored SIGTERM, the parent checked that it remained alive after 160 ms, then used SIGKILL only on that known child. Parent observed signal 9 and reaped it.

**Staff-level choice:** escalation is an operational trade-off—timely resource reclamation versus loss of in-flight and cleanup work. Define and measure a grace deadline, preserve request ownership and avoid destabilizing dependent services through aggressive simultaneous termination.

## 16. Parent wait status is not a shell exit code

When a child changes state, its parent can use \`wait()\`, \`waitpid()\` or more specialized interfaces to observe it. Linux provides macros for interpreting the status word; **do not manually compare the raw integer to a shell status code**.

~~~c
int status;
pid_t who = waitpid(child, &status, 0);
if (who < 0) { perror("waitpid"); return 1; }

if (WIFEXITED(status)) {
    printf("normal exit: %d\n", WEXITSTATUS(status));
} else if (WIFSIGNALED(status)) {
    printf("terminated by signal: %d\n", WTERMSIG(status));
}
~~~

- **\`WIFEXITED\`** means the child exited normally via return/exit/_exit; \`WEXITSTATUS\` is valid only then.
- **\`WIFSIGNALED\`** means signal termination; \`WTERMSIG\` is valid only then.
- **\`WIFSTOPPED\` / \`WSTOPSIG\`** apply to observed stop events with suitable wait options.
- **\`WIFCONTINUED\`** indicates a continued event when the relevant option and platform support are used.
- **\`WCOREDUMP\`**, when available, can indicate a signal-terminated child dumped core, but storing/accessing any artifact depends on system configuration.

**Observed lab:** the child with \`_exit(7)\` produced \`raw=0x700, exited=1, code=7\`; SIGTERM produced \`raw=0xf, signaled=1, signal=15\`; SIGKILL produced \`raw=0x9, signaled=1, signal=9\`. The raw status is **not** 1792 as a shell exit code.

A stopped child with \`SIGSTOP\` produced \`WIFSTOPPED\` and signal 19; after \`SIGCONT\` it later exited zero. A stop is a state change, not final termination.

## 17. Why shell codes 137 and 143 are evidence, not causes

Many shells express a command terminated by signal **N** using a status greater than 128, commonly **128 + N**:

- **137** can represent 128+9 (SIGKILL).
- **143** can represent 128+15 (SIGTERM).
- The convention is a shell-level mapping, not the \`waitpid\` raw status.

**A shell-visible 137 does not prove OOM.** It may follow deliberate \`kill -9\`, supervisor escalation, a kernel OOM kill or a program that explicitly returned 137. Kernel OOM evidence requires memory/OOM logs and scoped cgroup/host records. Likewise, code 143 does not prove graceful completion: it might reflect the default SIGTERM action with no cleanup, a wrapper forwarding a child status, or an explicit exit code.

~~~text
Three conceptual paths to shell-visible 137:

A) Kernel OOM mechanism → SIGKILL → shell maps to 137
B) Operator/supervisor → SIGKILL → shell maps to 137
C) Program itself exits(137) → shell reports 137

Same shell integer, different originating cause and wait mechanism.
~~~

**Evidence ladder:** first determine whether the *parent wait status* indicates normal exit or signal termination; then identify target instance, signal sender/orchestrator events, kernel OOM/cgroup records where relevant, application shutdown logs and timing. Do not “fix an OOM” by increasing memory just because an exit code ends in 37.

## 18. Stopped, continued, exited and reaped are distinct states

A process can be stopped and later continued without exiting. The parent can observe a stop with \`waitpid(..., WUNTRACED)\`, then resume the child using SIGCONT and later observe its terminal exit. That is a task lifecycle sequence rather than one final status.

~~~text
Child executes → SIGSTOP → stopped (T)
                          │ parent wait observes stop
                          └─ SIGCONT → runnable / executing
                                          │
                                          └─ exit → parent wait sees terminal exit
~~~

**Actual lab:**

~~~text
exit-stop child=617 ... stopped=1 stop_signal=19
exit-resume child=617 ... exited=1 code=0
~~~

**Boundary with Part 1.1.5:** this part uses \`waitpid\` as an **evidence interface**, not as a complete treatment of zombie accumulation, orphan adoption, PID 1, child-subreaper responsibilities or container init behavior. That follow-up lesson owns the full reaping model.

**Misconception:** “If a child is stopped, it should be declared dead and restarted.” A stopped task still exists; doubling it could create conflicting resource ownership.

## 19. The shutdown timeline: request → cleanup → timeout → escalation

Shutdown is a protocol spanning several ownership boundaries:

~~~text
T0  Supervisor/operator decides stop
T1  Target selected; TERM generated (sender can observe syscall result)
T2  TERM delivered/handled or pending/ignored
T3  Application begins shutdown sequence, if implemented
T4  Admission stops or readiness changes, if implemented
T5  In-flight work drains / resources flush, if successful
T6  Child process exits
T7  Parent/supervisor observes wait status
T8  Supervisor decides restart/removal/next action

Alternative:
T3–T5 fail to complete before grace deadline
       → targeted KILL (if policy allows)
       → exit without user-space shutdown hooks
       → T7 reports SIGKILL if observed
~~~

The **ordering of readiness changes versus intake cessation** is application-specific. The runtime may never reach T3 if a default signal terminates immediately or an uninterruptible kernel wait delays delivery. An app might log “shutdown started” but not achieve durable completion.

The lab's ignored-TERM escalation is a deliberately minimal instance: \`waitpid(WNOHANG)\` returned zero after 160 ms, then the parent sent SIGKILL, observed signal 9 and reaped the child. The timeline simulator in the interactive lesson has **illustrative** durations, not measured Spring Boot timings.

**Reliability trade-off:** long grace periods can preserve in-flight operations at the cost of slower rollout and retained resources; short grace periods can reduce downtime but increase dropped requests, incomplete retries or writes. Production design must quantify those costs with actual traffic and bounded tests.

## 20. Why a wrapper and exec can change termination ownership

The same Java command can have different process topologies depending on how it starts.

~~~text
Path A: a wrapper remains alive
 parent/supervisor → shell PID 700
                       └─ java PID 703
 shell must correctly manage child stop, signal forwarding and wait.

Path B: wrapper calls exec
 parent/supervisor → java PID 700
 The same PID now owns the Java executable image.
~~~

**Actual disposable observation:**

~~~text
wrapper-shell pid=632 child=634
PID    PPID    PGID COMMAND
632    631     630 bash
634    632     630 sleep

exec-wrapper-before pid=636
exec-wrapper-after same_pid=636 executable_comm=sleep
~~~

**Consequence:** if an operator signals shell PID 700, it is not automatically guaranteed to signal its child Java PID 703. A wrapper may forward signals, propagate exit statuses and wait, or it may fail at those responsibilities. An \`exec\` launcher can simplify direct signal delivery and supervision when no post-exec wrapper work is needed.

**Negative case:** a container exec-form entrypoint gives the Java executable as the initial process command, but container PID namespace, init, runtime policy and external orchestration still matter. A Dockerfile line alone is not proof of graceful shutdown or even that the built image ran successfully.

## 21. PetClinic API Gateway: exact source reality and shutdown hypothesis

The authoritative fork at [\`e8b747ab522721076cacb5cf688eb8a54ba8c5c9\`](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9) was **read**, not executed.

Source-grounded facts:

- [Root Maven POM](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/pom.xml) declares **Spring Boot 4.0.1** and **Java 17**.
- [Shared Dockerfile](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/docker/Dockerfile) uses \`ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]\`: exec-form, not a \`sh -c\` wrapper in that source.
- [API Gateway application](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/spring-petclinic-api-gateway/src/main/java/org/springframework/samples/petclinic/api/ApiGatewayApplication.java) starts through \`SpringApplication.run\`. It does not declare a custom shutdown handler in that inspected file.
- [Gateway application.yml](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/spring-petclinic-api-gateway/src/main/resources/application.yml) contains discovery-backed Customers/Visits/Vets routing and an optional/external Config Server import. It does not explicitly set \`server.shutdown\` or \`spring.lifecycle.timeout-per-shutdown-phase\` in that file.
- [README](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/README.md) documents IDE/\`mvnw spring-boot:run\`, Docker Compose and a separate \`nohup java -jar\` helper path. Those launch mechanisms can have different process ownership and supervisor behavior.

**Framework documentation nuance:** Spring Boot **4.x** documents graceful web-server shutdown enabled by default in its supported embedded web servers, including Reactor Netty, when the application context closes properly. That is a **framework documented default**, *not measured PetClinic behavior*. External Config Server properties, effective runtime configuration, chosen launcher, signal handling, server implementation, in-flight request pattern and the supervisor's deadline must be verified in an actual gateway session.

### What a real gateway shutdown test must measure

1. Pin the exact app artifact, external Config Server commit and launch topology (PID/TGID/starttime).
2. Establish a health/readiness baseline and controlled concurrent Gateway → Customers/Visits requests.
3. Capture a stable request ID and in-flight span, and note active connections.
4. Send a targeted SIGTERM through the actual deployment/supervisor interface.
5. Observe application-context shutdown logs, admission behavior, in-flight request completion/error, native process exit and parent/container exit status.
6. Repeat with an intentionally shorter allowed grace deadline and compare lost work, with rollback and all timeouts documented.
7. Avoid disclosing secrets or injecting destructive requests against customer data.

**Project-first decision:** no PetClinic code/config change is required for *this* foundational kernel signals lesson. The isolated Linux lab proves signal/disposition/exit primitives without inventing a gateway endpoint or changing domain behavior. Real graceful-draining behavior remains an explicitly deferred PetClinic evolution experiment.

## 22. Signal evidence: permissions, /proc and operational logs

Linux offers several independent evidence layers:

| Instrument | What it can establish | Key limitation |
|---|---|---|
| Return from \`kill()\` | Signal request accepted or rejected for target at call time | Not delivery, handler outcome or completed exit |
| \`waitpid()\` / \`waitid()\` | Child state and terminal status as observed by its parent | Does not identify original sender or OOM cause |
| \`/proc/<pid>/status\` | \`SigBlk\`, \`SigIgn\`, \`SigCgt\`, pending masks (\`SigPnd\`/\`ShdPnd\`) | Snapshot, permissions, state may change |
| \`ps\` / \`pstree\` | Task identity, ancestry, state at sampling instant | Cannot reconstruct historical signal delivery |
| \`/proc/<pid>/stat\` starttime | Helps distinguish task instances | Reading then signaling remains race-prone |
| Shell \`$?\` | Shell's transformed command status | May hide exit-versus-signal distinction |
| Supervisor/container events | Requested action, deadline, restart and exit context where supported | Event semantics depend on implementation/version |
| Kernel OOM logs/cgroup events | OOM-related evidence where captured | Not every KILL is OOM; source/scope must match |
| Application shutdown log | Code path executed and what app reported | Not proof that all work durably completed |

**Signal-mask inspection:** per-thread procfs status can expose blocked, caught and ignored sets. \`SigPnd\` corresponds to thread-directed pending signals, while \`ShdPnd\` corresponds to shared/process-directed pending signals. Interpret bitmasks with the correct signal numbering and kernel/namespace context.

**Sampling hazards:** the observed process may exit between \`ps\` and \`/proc\` read; procfs contents are not historical logs. A sender may be different from the watcher. Journal/systemd records require the relevant service-manager context and are **not** asserted for our disposable lab.

## 23. Lab protocol, safety boundaries and actual environment

**Actual environment:** isolated Debian 13, Linux kernel **6.18.57** x86_64, GCC **14.2.0**, Bash and Python 3. Observed timestamp **2026-11-17T09:52:15Z**. Exact PID numbers are ephemeral. Code is in the academy at [\`labs/1.1.4\`](../../../labs/1.1.4/run-local.sh).

~~~bash
cd labs/1.1.4
bash run-local.sh
~~~

The runner compiles C with strict warnings, creates a private temporary directory, runs several safe modes under short \`timeout\` bounds, creates a **private PTY** for Ctrl-C testing and removes temporary files. All signal targets come from known, directly owned child processes or a known worker pthread. The experiment does not target production PIDs, a user's controlling terminal, process group 0, PID -1, cloud workloads or an uninterruptible D-state task.

**Exception policy:** a failed or unsupported PTY test must be reported as blocked or failed, not silently treated as signal proof. If \`cc\`, Python PTY facilities or process permissions are missing, classify the affected experiment accurately. A successful run in one container does not establish behavior under every Linux kernel, supervisor or privilege setup.

For each lab: **predict → prepare → execute → observe → interpret → challenge → verify → decide**. Never convert a prediction into a recorded result. The [evidence document](../../../evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md) records actual output, numeric timestamps, exit assertions and gaps.

## 24. Labs A–C: TERM handling, Ctrl-C targeting and KILL escalation

### A. Default versus handled TERM

**Prediction:** default TERM leads to signal termination; handled TERM can set a flag and allow cleanup in ordinary code. **Verified:**

~~~text
term-default target=592 request_signal=15
term-default ... exited=0 signaled=1 signal=15
term-handled target=595 request_signal=15
term-handled child=595 handler_noticed=15 cleanup_in_main=yes
term-handled ... exited=1 code=0 signaled=0
~~~

**Interpretation:** this child observed the request and deliberately exited normally. It is not a demonstration of actual DB flush or Spring context shutdown. **Competing case:** a handler can set the flag while normal code fails to notice or finish cleanup. **Verification:** readiness handshake and wait-status macros.

### B. SIGINT via explicit target versus private terminal

**Prediction:** explicit process-directed SIGINT and a terminal-generated foreground-group SIGINT are distinct mechanisms that can produce the same terminal signal outcome. **Verified:** PID 598 died from targeted SIGINT; private PTY child 629 died from Ctrl-C generated on its own controlling terminal.

**Negative case:** an operator's Ctrl-C at a local terminal might not reach a remote service. **Verification:** C \`waitpid\` and Python \`os.waitpid\` independently identify signal 2. **Safety:** no real user terminal or unrelated group affected.

### C. TERM ignored, then bounded KILL

**Prediction:** an ignored TERM leaves the child alive at the deadline; KILL then terminates without running application cleanup. **Verified:**

~~~text
escalate target=601 request_signal=15
escalate after_deadline_waitpid=0 (0 means still alive)
escalate ... signaled=1 signal=9
escalate parent_observed_elapsed_ms=160.43
~~~

**Inference:** transmission of TERM is not a guarantee of exit. **Negative case:** a task stuck in a special kernel wait might not exit immediately on KILL, which our lab did not test. **Verification:** exact owned PID, deadline and parent status. **Engineering conclusion:** reason about escalation deadlines, blast radius and work loss separately from successful signaling.

## 25. Labs D–E: masks, pending acceptance, thread targeting and EINTR

### D. Pending state and a pthread-targeted signal

**Prediction:** blocked SIGUSR1 can become pending and be synchronously accepted; a specifically targeted pthread can accept blocked SIGUSR2 through \`sigwait\`. **Verified:**

~~~text
process-mask pid=603 SIGUSR1_pending=1
process-mask sigwait_accepted=10 pending_removed=yes
thread-mask target_thread=139835087144640 sigwait_code=0 accepted=12
~~~

**Observation:** the process reported pending SIGUSR1, then \`sigwait\` accepted it; a worker accepted SIGUSR2 sent with \`pthread_kill\`. The pthread handle printed is not a Linux TID. **Negative case:** if another thread leaves SIGUSR1 unblocked, the kernel may deliver the process-directed signal there instead. **Verification:** \`sigpending\` + \`sigwait\` + \`pthread_join\`, with success assertions.

### E. Read interrupted versus restarted

**Prediction:** a blocking pipe read can return \`EINTR\` without \`SA_RESTART\`; with restart configured, that particular blocking read can complete when data arrives. **Verified:**

~~~text
eintr child=607 read_return=-1 errno=4 handler_seen=10
restart child=610 read_return=1 errno=0 handler_seen=10 byte=x
~~~

**Interpretation:** signal handler execution and syscall continuation are separate mechanisms. **Negative case:** not all operations support automatic restart; blindly retrying non-idempotent writes can duplicate effects. **Verification:** byte and error assertions plus parent wait. **Operational consequence:** design cancellation and I/O error paths explicitly.

## 26. Labs F–G: wait-status interpretation and launch topology

### F. Normal exit, signal exit, stop and continue

**Prediction:** parent wait macros distinguish normal exit (0, 7), signal termination (TERM, KILL) and a stopped child later continued to exit. **Verified:**

~~~text
exit-zero ... raw=0x0 exited=1 code=0
exit-seven ... raw=0x700 exited=1 code=7
exit-term ... raw=0xf signaled=1 signal=15
exit-kill ... raw=0x9 signaled=1 signal=9
exit-stop ... stopped=1 stop_signal=19
exit-resume ... exited=1 code=0
~~~

**Reasoning:** stopped does not mean terminated; raw \`waitpid\` encoding is not shell status. **Negative case:** exit 137 can occur without SIGKILL if a program explicitly returns 137. **Verification:** C status macros and child exit status check.

### G. Shell waiting on a child versus \`exec\`

**Prediction:** a wrapper shell that awaits a child stays a separate PID from it; a shell using \`exec\` is replaced by the new command while preserving PID. **Verified:**

~~~text
wrapper-shell pid=632 child=634
632  631  630 bash
634  632  630 sleep
exec-wrapper-before pid=636
exec-wrapper-after same_pid=636 executable_comm=sleep
~~~

**Reasoning:** the launch topology determines the signal target and who must forward, wait and report. **Negative case:** a Dockerfile exec-form line does not show measured JVM shutdown. **Verification:** \`ps\`, \`/proc/<pid>/comm\` and shell waits. **Rollback:** no persistent background child or system-wide change.

## 27. Operational failure cases: reconstruct before remediating

**Case A — TERM was sent but gateway remained visible.** Possibilities: signal blocked/pending, handler ignored, process not the expected instance, shutdown cleanup still running, kernel waiting, wrapper mistaken for Java, or another process replacing the PID. **Probe:** confirm PID+starttime and exact launcher/supervisor target; observe status and log timestamps before escalation.

**Case B — Exit 137 appeared in a container dashboard.** Possibilities: operator/supervisor SIGKILL, kernel OOM kill, forced deadline escalation, or a program exit mapped to 137. **Probe:** inspect runtime exit reason, parent status if exposed, relevant cgroup OOM counters, kernel/supervisor events and memory-pressure timeline. Do not automatically allocate more RAM.

**Case C — TERM handler log said “cleanup complete” but an HTTP write was lost.** Possibilities: log preceding durable commit, timeout during downstream call, connection closure, lost retry ownership, or incomplete drain. **Probe:** correlate request IDs, datastore commit evidence, per-stage shutdown events and downstream status. Never treat a log line as proof of all effects.

**Case D — Shell wrapper terminated but Java remained.** Possibility: a wrapper did not forward SIGTERM to its child or incorrectly reaped/abandoned it. **Probe:** inspect actual process ancestry, wrapper signal policy, Java PID and container/supervisor ownership. Avoid broadcasting kill to an unknown group.

**Case E — Process appears stopped but not exited.** Possibility: SIGSTOP/job-control/tracing stop. **Probe:** distinguish \`T/t\` status from terminal exit, verify who issued stop and whether continue is appropriate.

**Case F — Application exits 143 but in-flight requests failed.** Reason: shell mapping tells us nothing about actual drain completion. **Probe:** reconstruct handled/default disposition, context close, ingress admission, active requests and enforced grace deadline. Do not report “graceful” from code 143 alone.

A Staff-level investigation states which claims are **observed**, which are **source-inspected**, and which are **hypotheses**; it chooses the least invasive probe that can falsify the leading explanation.

## 28. Independent exercises and adversarial assessment

Answer in your own words before consulting the guide:

1. Draw generation → targeting → pending → delivery → disposition → observable exit. Name at least three points where the process might remain alive.
2. What must be true about the native thread masks before you can predict which thread handles a process-directed SIGUSR1?
3. Explain how a blocked standard signal differs from an ignored signal and a queued realtime signal.
4. Why is \`printf\` in a signal handler unsafe even if it appears to work in a lab?
5. Show how a signal handler can interrupt blocking \`read()\`, and explain why \`SA_RESTART\` does not mean all syscalls restart.
6. Explain why a \`kill(pid,SIGTERM)\` return of zero is **not** a successful shutdown result.
7. Describe how an operator using numeric PID 420 could unintentionally signal a different process after a restart; propose a stronger handle.
8. Distinguish \`kill(pid,SIGINT)\` from Ctrl-C generated by a foreground terminal.
9. Interpret \`WIFSIGNALED=1, WTERMSIG=9\`; what does it prove and what does it not prove about OOM or sender identity?
10. Interpret shell statuses 137 and 143, including a program explicitly returning those integers.
11. Explain why SIGKILL does not run JVM shutdown hooks and why the kernel may still take time to report process exit.
12. Distinguish a stopped child from a terminated one using \`waitpid\` options and status macros.
13. Draw a shell-wrapper → Java topology and a direct exec → Java topology. Which process should the supervisor own and why?
14. Compare \`SIGHUP\` kernel meaning and an application's optional reload convention; what evidence establishes the application's chosen behavior?
15. Design a safe signal and shutdown experiment for PetClinic Gateway with upstream Customers/Visits traffic, Config Server pin, immutable launch SHA, correlated span evidence, a deadline and rollback. Explicitly state why the existing Linux lab is insufficient for this task.
16. Give a **45-second incident commander briefing** and **five-minute platform-engineer explanation** for “JVM exit code 137 after SIGTERM timeout,” separating known actions, observed exit, root-cause uncertainty and immediate mitigation.

### Worked reasoning guide

1. Target selection and permission may fail, signal can remain pending, handlers may ignore or perform ongoing cleanup, kernel wait can delay termination.
2. Process-directed signals are delivered to an eligible unblocked thread; any eligible thread may be chosen. Enforce masks if synchronously accepting in a designated worker.
3. Blocked stays pending until accepted/delivered; ignored signals generally have no future handler delivery; standard duplicates coalesce while realtime instances may queue.
4. Async handler can interrupt non-reentrant library code holding internal state. Limit to async-signal-safe notification or synchronous signal handling.
5. No-SA_RESTART pipe read returned EINTR; SA_RESTART variant continued. Syscall semantics vary, and idempotency is separate.
6. \`kill\` accepted the request; it did not wait, observe cleanup or see terminal status.
7. Numeric PID can be reused. Use exact supervisor ownership or pidfd, with scope/permission checks.
8. Terminal-generated SIGINT goes to foreground process group; positive-PID \`kill\` is process-directed.
9. Signal 9 caused that child termination. OOM, sender and cleanup outcome remain unproven.
10. Common shell mapping uses 128+signal, but explicit integer exits can look identical.
11. SIGKILL is uncatchable; user-space cleanup does not execute, while kernel task state/exit observation still matter.
12. \`WIFSTOPPED\` after \`WUNTRACED\` is not \`WIFEXITED\` or \`WIFSIGNALED\`.
13. Shell wrapper has post-launch ownership/forwarding duties; exec passes identity to Java where appropriate. Real supervisor policies determine choice.
14. HUP default is not universally reload; inspect handler, documentation, configuration and measured behavior.
15. Need actual gateway startup, Config Server pin, request tracers and application lifecycle evidence, not just C process lab.
16. Report who requested TERM, deadline, subsequent KILL and exit signal evidence; withhold OOM or graceful-drain claims until corroborated.

| Mastery domain | Memorization insufficient | Senior/Staff evidence |
|---|---|---|
| Signal lifecycle | Knows SIGTERM/SIGKILL | Predicts generation, delivery, mask and disposition under competing conditions |
| Thread/process targeting | Can run \`kill\` | Identifies exact PID/TID/group scope and permission/race risks |
| Async safety | Installs arbitrary handler | Uses minimal safe notification, explains EINTR and bounded cleanup |
| Exit interpretation | Recognizes 137/143 | Separates wait status, shell convention, sender and root cause |
| Shutdown design | Says “graceful” | Specifies admission, in-flight work, deadline, escalation and observability |
| Evidence | Reads a single log | Correlates target identity, timestamps, event provenance and completion |
| Operational leadership | Suggests kill -9 | Balances safety/blast radius, rollback, reversibility and incident communication |

**Passing CI verifies the artifact and disposable experiments, not an engineer's independent explanation or production safety.**

## 29. Synthesis and handoff to Part 1.1.5

Carry forward these distinctions:

**A signal request is not guaranteed delivery. Delivery is not guaranteed termination. A handler is not guaranteed cleanup. A process exit is not proof of graceful work completion. A shell status is not a root-cause diagnosis.**

The reliable procedure is to identify the target **instance**, record the generation and permission context, inspect masks/handler policy, observe the actual exit through an appropriate parent/supervisor, and then corroborate operational consequences using application and dependency evidence.

Part 1.1.5 takes the next lifecycle question: **What happens after a process exits, when its parent fails to wait, or when the parent disappears?** It owns PID 1, zombies, orphans and child reaping. Do not mark it authored based on this lesson's introductory wait-status labs.

---

## Sources and evidence boundaries

- [Exact Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) and previous lesson manuscripts.
- [Part 1.1.4 verified standalone evidence](../../../evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md) and [safe runner](../../../labs/1.1.4/run-local.sh).
- [PetClinic immutable source checkpoint](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9).
- [Linux signal(7)](https://man7.org/linux/man-pages/man7/signal.7.html), [sigaction(2)](https://man7.org/linux/man-pages/man2/sigaction.2.html), [signal-safety(7)](https://man7.org/linux/man-pages/man7/signal-safety.7.html), [waitpid(2)](https://man7.org/linux/man-pages/man2/waitpid.2.html), [pidfd_send_signal(2)](https://man7.org/linux/man-pages/man2/pidfd_send_signal.2.html), [Spring Boot 4 graceful shutdown reference](https://docs.spring.io/spring-boot/4.0-SNAPSHOT/reference/web/graceful-shutdown.html).

Signal numbers, timestamps and actual \`waitpid\` results come from the disposable Linux runtime record. All process-graph IDs, shutdown simulations and PetClinic request paths are explicitly conceptual or source-inspected—not measured gateway execution.
