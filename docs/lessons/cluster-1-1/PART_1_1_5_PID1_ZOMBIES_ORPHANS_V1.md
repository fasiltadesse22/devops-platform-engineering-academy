# Part 1.1.5 — PID 1, Zombies, Orphans and Child Reaping

> **DevOps & Platform Engineering Academy V0.9 · Cluster 1.1 / Chapter C02.** Prerequisite: Part 1.1.4. **Evidence contract:** the repository records actual bounded C child-lifecycle experiments and an optional PID-namespace probe separately. PetClinic is source-inspected, **not runtime-tested**. Illustrative process trees, PID values and animations must never be mistaken for execution traces. **Mastery is not certified by CI.**

## 1. An apparently healthy service with a growing process count

A gateway returns HTTP 200 from its health endpoint, and JVM heap utilization appears steady. Yet a host-level process monitor reports a growing count of entries called `<defunct>`. The operator suggests adding memory. Another engineer suggests sending `kill -9` to those entries. Someone else notices their PPIDs and concludes the children must have become orphaned.

Those interventions rest on three distinct misunderstandings. A **zombie** is not a running worker to be force-killed; its code has already ceased executing. An **orphan** is a child that has lost its original parent and may still be alive. And an increasing count of **native JVM threads** is not the same as accumulating independent unreaped child processes.

The central question is one of **ownership after termination**:

> When a child stops executing, which entity is responsible for observing its final result, and how does Linux preserve that responsibility if the original parent exits?

A process can finish its user-space work without disappearing instantly from every kernel accounting structure. The kernel needs a way for a parent to find out *which child completed, by which mechanism, and with what status*. Correct system software therefore manages the terminal state of a child as deliberately as its creation.

**Operational goal:** distinguish `exit` from `wait`, `orphan` from `zombie`, process ancestry from process-group membership, and a running container PID 1 from a robust child supervisor. Reproduce the transitions using a handful of disposable processes and evidence from the relevant `/proc` scope.

## 2. Reuse the exact identity and signal model from Parts 1.1.1–1.1.4

Part 1.1.1 showed that `fork()` creates a child execution context and `execve()` replaces a process image without changing its PID. Part 1.1.2 separated PID, PPID, TID/TGID, sessions, groups and PID namespaces. Part 1.1.3 established that `R`/`S`/`D` are scheduler/wait-state observations, whereas `Z` is an exit-lifecycle observation. Part 1.1.4 separated signal generation, delivery, process termination, and the parent's interpretation of wait status.

We now join those four models:

~~~text
a parent process         fork()               a child process
PID 2400  ──────────────────────────────────→ PID 2401, PPID 2400
   │                                               │
   │                                    executes / waits / signals
   │                                               │
   │                                    exits: last user code has run
   │                                               ↓
   │                                most execution resources released
   │                                waitable exit information retained
   │                                               ↓
   │                                   zombie Z, if still waitable
   │                                               │
   └─────────────── waitpid(2401, ...) ────────────┤
                          ↓                        ↓
                   status returned            child is reaped
~~~ 

This is a **conceptual ordinary child-lifecycle path**, not a promise that every child is observable in `Z` or that kernel cleanup occurs as a single user-visible atomic instruction. A child may be automatically reaped under suitable `SIGCHLD` dispositions; its original parent may exit; another parent may adopt it; and per-thread kernel bookkeeping has additional complexities.

**Correct unit of investigation:** a `waitpid`-eligible child process belongs to a parent/eligible reaper. A pthread created inside a Java process is normally a native task in a thread group, *not* an independent subprocess that an ordinary parent reaps with `waitpid`.

## 3. Exit is a transition, not a completed parent-child protocol

A C child can return from `main`, call `exit`, invoke `_exit`/`_Exit`, or terminate due to a signal. These paths differ in user-space flushing, atexit callbacks, signal behavior and thread-group consequences. They can all lead to kernel exit handling and parent-observable status.

- **`return` from main / `exit()`**: normal C runtime termination path; appropriate callbacks and buffered streams may be processed. Success of every business side effect is not implied.
- **`_exit()` / `_Exit()`**: bypass normal C stdio flushing/atexit processing and enter the process exit path; usually appropriate immediately after `fork()` in minimal error-safe child branches.
- **Signal termination**: parent status can report `WIFSIGNALED` and `WTERMSIG` instead of `WEXITSTATUS`, when a waitable parent observes it.
- **Multithreaded group exit**: the observable termination semantics of the process may involve several tasks; one native thread's transient state is not the entire process lifecycle.

As part of termination, the kernel releases almost all ordinary running resources: address-space mappings, execution contexts, and file ownership references are disposed of according to their own reference counts and any shared ownership. The child does **not** need a living userspace stack or an executing handler to remain waitable. A smaller kernel record can persist until the responsible parent consumes the child's final status.

**Engineering implication:** a child no longer handling requests is not equivalent to the parent having accounted for its termination. Application health endpoints generally measure a different contract.

## 4. Why Linux retains the zombie record

Imagine a parent launches two helpers to calculate results and immediately continues with other work. The first helper might exit while the parent is busy. If the kernel immediately erased *all* trace of the helper on exit, the parent could miss the result forever and could not reliably distinguish “completed normally with status 7” from “killed by signal 9.”

The retained waitable termination record solves this coordination problem. An ordinary, already-exited but unreaped child can appear as a **zombie** in the `Z` state. It has completed execution. Its minimal bookkeeping includes enough identity and status to satisfy the parent wait contract; it is not a normal runnable task or a process that continues making progress.

~~~text
Running child      Zombie child          Reaped child
instructions       no user instructions  no remaining waitable entry
address space      released              absent
CPU execution      none                  none
waitable status    available to parent   consumed
ps STAT            R/S/etc.              Z
~~~ 

That table deliberately avoids claiming a fixed byte count of kernel memory. Actual implementation details change with kernel version, thread group and namespace. A zombie can still use a slot/record in process-ID/accounting structures and therefore can become operationally harmful in large persistent populations, even though it is not continuously consuming user-space CPU and memory as a living workload would.

**Critical negative test:** sending `SIGKILL` to a zombie does not make it execute a handler or cause its parent to reap it. In a bounded lab, an owned exited child remains `Z` until the parent waits. The exact return code of `kill()` against an exited entry is not the evidence that matters; the unchanged state before wait and disappearance after wait are.

## 5. There is no single universal observable zombie interval

A naïve animation might say every process *must* remain a zombie for 200 ms. Linux makes no such promise. If a responsible parent waits promptly, the waitable interval may be too short for `ps` to sample. If the parent configures appropriate child-status behavior, the kernel may arrange automatic reaping without a lasting zombie visible to user space.

The useful distinction is logical, not stopwatch-based:

1. The child has not yet terminated.
2. The child has terminated and a waitable result is retained.
3. A parent or eligible reaper obtains and consumes that result.
4. The child no longer has a waitable termination record.

**Observation trap:** not seeing a `Z` in one sampling interval does not prove that no child exited; the event could have been reaped between samples. Conversely, the presence of a `Z` proves the child has already exited (not that it is sleeping because a dependency is slow).

**Operational test:** use an explicit parent/child handshake to arrange a short, bounded interval *after child exit and before wait*, then observe `/proc/<pid>/status` and `ps -o pid,ppid,stat`. Exit should be separately confirmed with a wait-status macro, not guessed from a snapshot alone.

## 6. wait(), waitpid() and the parent-child contract

`wait(&status)` waits for an eligible child state change and normally reaps one terminated child. `waitpid(pid, &status, options)` lets the caller select a specific child, a process group, or any eligible child depending on the PID argument and flags. `waitid()` offers richer `siginfo_t` and selection forms. These are interfaces to child relationships, **not generic system-wide zombie deletion APIs**.

~~~c
int status = 0;
pid_t observed;
do {
    observed = waitpid(owned_child_pid, &status, 0);
} while (observed == -1 && errno == EINTR);

if (observed == owned_child_pid) {
    if (WIFEXITED(status)) {
        printf("normal exit %d\n", WEXITSTATUS(status));
    } else if (WIFSIGNALED(status)) {
        printf("signal %d\n", WTERMSIG(status));
    }
}
~~~

The code handles interruption of `waitpid` rather than assuming no other signal can arrive. It does not blindly call `WEXITSTATUS` on a signaled or stopped child. If a specific target is not actually the caller's waitable child, `waitpid` can fail with `ECHILD`. On Linux, thread-group-related wait semantics can be more nuanced than a simplistic “only the original forking thread waits” rule, so application code must follow the documented interfaces.

**Trade-off:** waiting on a known child can be useful when its result is owned by a specific operation. A supervisor managing dynamic descendants generally needs an event loop that drains *all relevant* completed children and associates their IDs with supervision records.

## 7. Nonblocking wait, EINTR and ECHILD: exact meanings

`waitpid(-1, &status, WNOHANG)` can produce three fundamentally different results:

| Return | Meaning | Appropriate response |
|---|---|---|
| Positive child PID | An eligible child status was collected (and may have been reaped) | Decode, record, continue draining |
| 0 | Eligible children exist, but none have a reportable state change under this call | Return to event loop; do not busy-spin |
| -1 with `ECHILD` | No eligible waitable children matching the selection remain | Treat as empty reaping set, not a successful reap |
| -1 with `EINTR` | The wait was interrupted by a signal | Retry as appropriate to the application state |
| Other error | Interface, option or permission error | Preserve evidence; do not silently mark work complete |

**Negative case:** a routine returning zero with `WNOHANG` does **not** mean the parent has no children; it means none currently qualifies for the requested report. `ECHILD` after all children were reaped is expected. The same `ECHILD` can arise under explicit `SIGCHLD` ignore / auto-reap configurations; investigate before calling it a leak.

A bounded supervisor should avoid a tight polling loop of `waitpid(-1,WNOHANG)` returning zero, because that creates needless CPU activity. It should use properly coordinated notifications or other event sources and then drain the waitable set.

## 8. waitid(WNOWAIT): observe without consuming

`waitid()` with `WNOWAIT` allows inspection of a qualifying child's status **without reaping it**. This is crucial for distinguishing “I saw its exit” from “I discharged my parent responsibility.”

~~~c
siginfo_t info = {0};
if (waitid(P_PID, child, &info, WEXITED | WNOWAIT) == 0) {
    // info.si_pid, info.si_code, info.si_status describe observed exit.
    // Child is still waitable.
}
int st;
waitpid(child, &st, 0);  // final consumption/reaping
~~~

A later `waitpid` still returns the child because `WNOWAIT` explicitly leaves the waitable state available. Only after the final reap should another wait of that same child return `ECHILD` (subject to PID reuse and selection cautions).

This mechanism matters in tracing and supervisor designs that need to inspect before making a second decision. Leaving a child waitable indefinitely in the name of “diagnostics” is still an unreaped-child problem.

**Evidence plan:** record `si_pid`, `si_code`, `si_status` and `/proc` state after the peek; then collect the final `waitpid` result and confirm no waitable child remains. Distinguish the actual lab output from this illustrative pseudocode.

## 9. SIGCHLD is a notification, not one message per child

When children exit or change relevant state, Linux may generate `SIGCHLD` for the parent, subject to signal disposition and flags. Part 1.1.4 established that traditional standard signals typically **coalesce** rather than queue unlimited identical notifications.

Suppose three children finish while one `SIGCHLD` is already pending. The parent cannot assume it will receive exactly three handler invocations. A robust parent treats the notification as “some child state may need attention” and **drains the waitable set**.

~~~text
Child A exit ─┐
Child B exit ─┼─> SIGCHLD pending / delivered (possibly coalesced)
Child C exit ─┘
                              │
                              ▼
Parent: waitpid(-1, WNOHANG) repeatedly
        → collect child A
        → collect child B
        → collect child C
        → ECHILD / no more matches
~~~ 

The number of observed handler invocations is not a safe proxy for the number of completed children. A handler that performs complex logging or locks inside asynchronous signal context can introduce further defects. Often the handler should only set a minimal flag or write to an already-prepared async-signal-safe notification channel; the main control loop drains and records children.

**Trade-off:** POSIX signal delivery can race with the parent checking its flag and going back to sleep. Use appropriate mask-aware waiting, a self-pipe, synchronous `sigwait` design or equivalent event loop integration; a simplistic “check flag, then pause” sequence can miss a wakeup.

## 10. A bounded, correct reaping loop

One safe conceptual building block for a single-threaded parent is:

~~~c
for (;;) {
    int st = 0;
    pid_t id = waitpid(-1, &st, WNOHANG);
    if (id > 0) {
        record_result(id, st);  // ordinary control flow, not signal handler
        continue;
    }
    if (id == 0) break;
    if (errno == EINTR) continue;
    if (errno == ECHILD) break;
    record_error(errno);
    break;
}
~~~

**What this does well:** collects every currently eligible child status that matches its selection, handles interruption, and avoids interpreting a zero return as a completed reaping event. **What it omits:** production shutdown coordination, per-child ownership maps, concurrent threads, stop/continue events, signals generated during observation, and a race-free notification/event-loop design.

**A second subtlety:** `waitpid(-1,...)` can consume an eligible child belonging to a library or subsystem that expected to wait for it independently. A JVM embedding native launchers or a complex process supervisor must coordinate ownership. “Reap all children” is a deliberate design policy, not universally safe to retrofit into any arbitrary service.

**Failure case:** a SIGCHLD handler calls `waitpid` once per notification and stops. Multiple children can exit between notifications, leaving some zombies. **Remediation:** use a correct nonblocking draining loop in the parent that actually owns the children and preserve a map of their status.

## 11. SIGCHLD ignored, default and SA_NOCLDWAIT are not identical

The default action for `SIGCHLD` is often described as “ignore,” but Linux has an important distinction between **default disposition** and **explicitly installing `SIG_IGN`**. Under POSIX/Linux semantics relevant to current systems, explicitly ignoring `SIGCHLD` or setting `SA_NOCLDWAIT` can arrange for children not to remain zombies and change the behavior of `wait`, frequently ending in `ECHILD` after all children have exited.

By contrast, merely leaving `SIGCHLD` at its default disposition does **not** mean the parent has automatically opted into those explicit no-zombie semantics.

`SA_NOCLDSTOP` affects whether stop/continue changes generate SIGCHLD notification; it does not substitute for termination reaping. `SA_NOCLDWAIT` has additional cross-platform notification details; never assume SIGCHLD delivery behavior under that flag is identical on every POSIX implementation.

**Architecture judgment:** auto-reap can be appropriate when the application truly does not need child exit statuses. But for a supervisor that must detect failure and restart a child, silently discarding statuses can destroy useful evidence and violate its contract.

**Never modify PetClinic's SIGCHLD disposition merely to make a toy demonstration pass.** First prove that it launches children and that your change fits JVM/runtime semantics.

## 12. Orphaned does not mean dead

An orphan is a child whose **original immediate parent has exited** while the child still exists. It may be runnable, sleeping, running or later exiting. Reparenting establishes a new entity responsible for the child's lifecycle; it is not the same thing as killing the child.

~~~text
Before parent exit                  After parent exit
Supervisor PID 300                  Supervisor PID 300
    └─ Parent PID 310                  └─ Child PID 311  ← adopted
          └─ Child PID 311

Child 311 can still be alive and execute ordinary instructions.
Its PPID may change, but it does not become Z merely because of that change.
~~~ 

The numbers above are **illustrative**. In a real Linux hierarchy, adoption may be by an eligible living subreaper or the relevant namespace's init, not always visible global PID 1.

There are three separate cases to reason about:

1. **Living orphan:** parent exits first, living child is reparented, then continues.
2. **Zombie under living parent:** child exits first and parent has not waited; `Z` persists until reaping or changed parentage/disposition.
3. **Zombie whose parent exits:** the exited child's waitable status is transferred through adoption; eligible adopter is responsible for collecting it.

**Falsification exercise:** observe PPID before/after parent exit and `State` of the child at the same times. A PPID change shows parentage, not whether the child has executed since that observation.

## 13. Reparenting: who adopts a descendant?

Linux assigns orphaned children to an eligible responsible ancestor/subreaper or a PID-namespace init process as appropriate. The adoption target depends on namespace and hierarchy; it is not a fixed “all orphans go to host PID 1” rule.

A nearest **living** ancestor designated as a child subreaper can adopt orphaned descendants, while ordinary ancestors may not be selected in the same way. If there is no appropriate subreaper in the chain, the orphan is adopted by the relevant init process.

~~~text
Namespace init PID 1
   └─ service manager (subreaper, PID 70)
         └─ shell parent PID 80
               └─ helper PID 90

When shell 80 exits:
    helper 90 → adopted by nearest qualifying subreaper 70
When helper 90 later exits:
    subreaper 70 → responsible for wait/reap
~~~ 

**Why the kernel does this:** the child can continue normal execution while retaining a parent-facing exit-observation path. Without a surviving reaper, completed descendants could accumulate indefinitely.

**Negative case:** changing `PPID` to a different number does not mean the helper became “unkillable,” and `kill(SIGKILL)` does not directly discharge the adopter's wait responsibility.

## 14. Child subreapers: explicit intermediate lifecycle ownership

Linux provides `prctl(PR_SET_CHILD_SUBREAPER, 1)` to mark an ordinary process as a **child subreaper**. When a descendant becomes orphaned, the nearest living ancestor that is an eligible subreaper can become its new parent and eventually receive its `SIGCHLD` / waitable termination result.

This gives supervision layers a way to collect grandchildren even when intermediate shells or helpers disappear.

~~~text
Subreaper R
  └─ launcher L
       └─ grandchild G

L exits:
  R (subreaper)
   └─ G (adopted, still alive)

G exits:
  R --waitpid(G)--> G's exit status retained and consumed
~~~ 

**Crucial scope:** marking a process as a subreaper is *not* the same as becoming host PID 1; it does not grant magical authority to reap arbitrary unrelated processes. The relationship remains descendant-based within the relevant PID namespace ancestry and Linux's reparenting rules.

**Operational trade-off:** a subreaper improves accountability for descendants but must itself implement a correct wait/reaping policy and supervise the processes it adopts. Setting the attribute without a reaping loop may simply move the leak to a different parent.

## 15. The subreaper attribute and process creation

The child-subreaper attribute has **unusual inheritance semantics**:

- It is **not inherited across `fork()` or `clone()`** by an ordinary new child.
- It is **preserved across `execve()`** for the process that already holds it.
- An orphaned descendant is adopted by the nearest eligible *living* ancestor subreaper, rather than by just any process whose name includes “init.”
- When the subreaper itself dies, responsibility moves according to the remaining ancestor/namespace init rules.

Why this matters: `execve` replaces the program image, not the process identity. An executable can continue the role of an established subreaper. By contrast, a newly forked child does not automatically receive that same role.

**Boundary case:** other prctl attributes can have different inheritance rules; do not generalize “all prctl state survives fork” from unrelated APIs. This exact distinction is documented by `PR_SET_CHILD_SUBREAPER(2const)`.

**Lab design:** the disposable supervisor calls `PR_SET_CHILD_SUBREAPER` and validates `PR_GET_CHILD_SUBREAPER`, then forks an intermediate parent and grandchild; the intermediate exits, and the supervisor observes the grandchild's new PPID and reaps it. Its own process is not host PID 1.

## 16. PID namespaces: one task, multiple visible numeric PIDs

A Linux PID namespace defines the set of PIDs visible to processes inside that namespace. A task can have a PID in the ancestor namespace and a *different* PID in a child namespace. The first task created in a new PID namespace becomes PID 1 for that namespace.

~~~text
Host PID namespace                  Nested PID namespace
  PID 9001   (same task)             PID 1  ("init")
  PID 9010   (child of 9001)         PID 2  (child of 1)

Same kernel tasks; different observer-relative PID numbers.
An outside observer can see descendant namespace tasks.
An inside observer cannot generally address arbitrary ancestor tasks.
~~~ 

These PIDs are illustrative. `NSpid` in procfs can expose namespace-relative PID mappings from an appropriate observer's procfs view. For a correct comparison, record the mount namespace/procfs context and task identity; a stale host `/proc` mount inside a child PID namespace can report misleading values.

**Why this exists:** container-like isolation needs stable local process numbering and bounded visibility without requiring a separate kernel. It does not make PID 1 a service supervisor by itself.

The optional Lab G attempts a disposable user/PID namespace and observes its PID 1 and a child only when the environment allows it. If unprivileged namespace creation is prohibited, **G is blocked**, not fabricated.

## 17. Why PID 1 in a namespace is special

Each PID namespace's init process serves as the ultimate parent/reaper within that namespace and has specific signal-handling semantics. Linux intentionally treats signals targeting a namespace init differently from ordinary same-namespace processes to avoid accidentally destroying the namespace's fundamental lifecycle owner.

Documented Linux PID-namespace behavior restricts which signals are delivered to init from peers in the same namespace, depending on whether init established a handler; `SIGKILL`/`SIGSTOP` sent by a privileged ancestor-namespace process have special handling. The exact rules involve the caller's namespace and capability context. Therefore “PID 1 ignores every signal” is **wrong**, and “PID 1 always responds to SIGTERM like a normal process” is also **wrong**.

**Boundaries:**

- Host PID 1 may be `systemd` or another init, with its own runtime behavior. This is not universally the same as a container's PID 1.
- A containerized Java process may be its namespace PID 1 under one launch configuration, or a lightweight init may occupy that position under another.
- The presence of PID 1 is not proof that it has correct SIGCHLD handling, child adoption logic, signal forwarding or graceful shutdown behavior.
- Do not test the real host PID 1 by signaling it. Any namespace PID 1 test must be a **new disposable namespace** and subject to local privilege checks.

Detailed Docker/container entrypoint and orchestration semantics belong to Cluster 2.2; systemd supervision belongs to Part 1.1.6.

## 18. What happens when namespace init exits?

Linux documents a critical coupling: if the init process of a child PID namespace terminates, the kernel terminates the remaining processes in that namespace, typically via `SIGKILL`. This is a **namespace lifecycle property**, not evidence that the terminating init performed graceful user-space cleanup for its children.

~~~text
Child PID namespace
 ├─ PID 1   namespace init
 ├─ PID 2   helper process
 └─ PID 3   application process

PID 1 exits
      ↓
Kernel tears down the remaining PID namespace process population
      ↓
Remaining tasks receive forced termination, not app-level drain guarantees
~~~ 

**Safety:** never attempt this on the initial host namespace. An optional controlled test may inspect a disposable nested namespace if permitted; if unshare fails with EPERM or another restriction, report the exact failure and teach this consequence through official documentation instead.

**Architectural lesson:** assigning a generic application process PID 1 can introduce process-reaping and signal responsibilities it was never designed to assume. However, blindly injecting an init wrapper is not automatically correct either; first inspect actual subprocess topology and the container runtime's PID 1 behavior.

## 19. PPID, PGID, SID and TID answer different questions

A Linux process has multiple overlapping relationships:

| Evidence | Question answered | What it does not answer |
|---|---|---|
| PID / TGID | Which process instance? | Who owns its work or child reaping policy? |
| PPID | Current immediate parent? | Whether this child exited normally |
| PGID | Which process group? | Which direct ancestor created it |
| SID | Which session? | Which child received a signal |
| Native TID | Which schedulable thread? | Whether it is a separately waitable subprocess |
| `STAT=Z` | Is it an exited retained child? | Whether its original parent still exists |
| `Threads: N` | How many native tasks in a thread group? | How many independent child processes exist |
| `NSpid` | PID values relative to namespace levels | Which namespace's init/reaper is implemented correctly |

A `ps` entry whose `PPID=1` can be a **running adopted orphan** with `S` state, not a zombie. A native thread's per-TID procfs entry is not an independent child process status waiting for the JVM's parent to reap.

**Negative case:** a headline dashboard showing “500 processes” is often a mixture of command filtering, PID namespace scope, task/thread counting and genuinely separate process IDs. Validate the metric definition before diagnosing a leak.

## 20. A child-process leak versus thread growth

A process leak means unintended accumulation of **living or retained process instances** beyond expected lifecycle needs. A zombie accumulation is a more specific case: exited instances remain waitable and uncollected. Native thread growth inside one JVM process is yet another phenomenon.

~~~text
Scenario A: 1 parent + 3 exited unreaped children
Parent PID 500  (one living process, perhaps 1 native thread)
 ├─ PID 501    Z
 ├─ PID 502    Z
 └─ PID 503    Z
Waitable child records: 3

Scenario B: 1 JVM process + 3 additional pthread/native workers
JVM TGID 600
 ├─ TID 600
 ├─ TID 601
 ├─ TID 602
 └─ TID 603
Independent child-process exit records: 0
~~~ 

Both scenarios can increase a task-count metric, but the required remediation differs radically. In A, examine child launch/reaping ownership. In B, examine thread creation, executor behavior and native TID accounting. Sending SIGKILL to a zombie in A accomplishes neither task; changing a JVM thread pool to “fix reaping” lacks causality.

Lab H observes a bounded population of three disposable zombie children alongside three additional pthread workers, then reaps/joins all of them. The output distinguishes process relationships from per-process `/proc/self/task` enumeration.

## 21. A forensic evidence plan with minimal observer effects

Start with the service, instance and namespace boundary, then inspect a consistent set of PIDs and task states:

~~~bash
# Read-only examples; substitute actual known PID safely.
ps -eo pid,ppid,pgid,sid,stat,comm | head -50
ps --ppid "$PARENT_PID" -o pid,ppid,stat,etime,comm
ps -T -p "$PARENT_PID" -o pid,spid,stat,time,comm
grep -E '^(Name|State|PPid|NSpid|Threads):' "/proc/$CHILD_PID/status"
readlink "/proc/$CHILD_PID/ns/pid"
cat /proc/1/comm
~~~ 

**Data typing:** `ps` is a snapshot; an observed `Z` is a retained exited state; PPID is a relationship **at observation time**; `NSpid` is relative to namespace visibility; `Threads` is an aggregate of live native tasks for one process. **Temporal baseline:** record timestamp, parent/child PID *and starttime*, namespace identifiers, launcher and relevant process creation/exit events.

**What it cannot prove:** the exact moment an orphan was adopted, a complete SIGCHLD delivery history, real PetClinic subprocess behavior or who omitted a wait call. For historical causality, add appropriately scoped process/event tracing, supervisor logs and source analysis, with time correlation and permission assessment.

**Negative case:** a zombie may disappear between `ps` and `/proc` reads because its parent reaped it. Never claim “the process does not exist” solely from a race without noting that observation window.

## 22. PetClinic source mapping: Java threads are not forked children

The separate [PetClinic fork](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9) remains at source baseline `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`. Source inspection establishes Spring Boot 4.0.1/Java 17, an API Gateway module, a shared [Dockerfile](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/docker/Dockerfile) with an exec-form Java entrypoint, and development launch variants documented in its README.

**What source can support:**

- The container image describes Java as the direct executable rather than wrapping it in `sh -c` for the Dockerfile's entrypoint.
- Development launch via Maven, an IDE or helper scripts can have different parent/child process ownership.
- The JVM creates native threads internally; those TIDs are not ordinary subprocesses automatically collected through the API Gateway's `waitpid()` loop.

**What has *not* been observed:** whether this specific PetClinic gateway launches child OS processes during a running workload; whether any subprocess becomes orphaned or zombie; who occupies PID 1 in an actual runtime container with its chosen options; or whether the JVM/relevant init correctly reaps every potential grandchild.

**Project-first decision:** do not add artificial process creation or an init wrapper merely to satisfy the lesson. The isolated Linux subreaper and wait laboratories test these kernel mechanisms directly and safely. Any future PetClinic change should be supported by a measured real problem and a tested operational contract.

## 23. Architecture judgment: when an init/subreaper helps—and when it does not

An init/subreaper is justified when a workload genuinely needs a designated owner to adopt and reap descendants left behind by intermediate launchers. But a robust deployment also needs **signal forwarding, shutdown deadlines, exit-status propagation, process-group scope, resource limits and observability**. An init wrapper that reaps correctly but fails to forward SIGTERM can still break graceful service termination.

Conversely, a Java process that never forks child OS processes may not require a bespoke child reaper merely because its PID equals 1. An unnecessary wrapper increases moving parts and can change the termination target/launcher topology.

**Design comparison:**

| Topology | Potential advantage | Critical obligation |
|---|---|---|
| Direct exec-form Java as namespace PID 1 | Simple main-process identity | Understand namespace init signal semantics and reaping for any descendants |
| Shell wrapper + Java child | Pre/post-launch control, environment handling | Forward signals, wait for Java, propagate exit, manage descendants |
| Lightweight init + Java | Dedicated reaping, forwarding under documented policy | Confirm forwarding, group cleanup, status, timing and runtime options |
| Host systemd service | Mature host supervision interfaces | Unit process type, KillMode, timeout, restart semantics; Part 1.1.6 |

Do not prescribe Docker `--init`, `tini`, a shell wrapper or `systemd` without a measured process topology and evidence of a lifecycle requirement. Cluster 2.2 will exercise detailed container-specific decisions.

## 24. Lab A — Normal exit and the wait boundary

**Prediction:** a child created by `fork()` exits with code 7; its parent waits and obtains that status; the child is no longer waitable afterward.

**Execution:** the disposable C parent forks one child, prints PID/PPID, the child calls `_exit(7)`, and the parent calls `waitpid(child,...)`. It prints `WIFEXITED` and `WEXITSTATUS`, then performs a read-only procfs check.

**Evidence:** the reproducible script is [`labs/1.1.5/run-local.sh`](../../../labs/1.1.5/run-local.sh), with actual run output recorded separately in [`EXECUTION_EVIDENCE_V1.md`](../../../evidence/cluster-1-1/part-1-1-5/EXECUTION_EVIDENCE_V1.md). Do not demand fixed PID values across runs.

**Interpretation:** a normal exit is distinct from the subsequent parent-observed wait. **Alternative:** a child could be signal-terminated or automatically reaped under different SIGCHLD configuration. **Negative case:** `waitpid` cannot reap an unrelated process simply because the caller knows its numeric PID. **Verification:** successful exit 7 status and final removal of the waitable record. **Staff judgment:** log child identity and status at the ownership boundary.

## 25. Lab B — Bounded zombie, failed signal remedy, successful reap

**Prediction:** if a child exits before its parent waits, the kernel retains a temporary `Z` entry; sending SIGKILL to that already-exited child does not turn it into a running process or reap it; the parent wait removes its status.

**Setup:** the parent forks one child that immediately exits with code 23. The parent polls its own child's procfs status for a bounded interval until `Z` is observed, without waiting yet. It then attempts a signal to that *known owned* exited child, observes `Z` again, and finally waits.

~~~text
Expected classification, not fixed output:
B-before-wait ... State: Z (zombie)
B-kill-zombie ... state_after: Z (zombie)
B-reaped ... WIFEXITED=1 WEXITSTATUS=23
B-after-wait proc_present=0
~~~ 

**Causality:** the parent's wait is the decisive action. **Negative case:** `kill` success/failure semantics on an exited record can be environment-dependent; neither result proves reaping. **Verification:** `Z` before wait and no procfs child entry after wait. **Safety:** one short-lived child, time-bounded observation and deterministic final wait; not a zombie storm.

**Operational consequence:** investigate the parent/reaper rather than issuing `kill -9` to zombie PIDs in a production runbook.

## 26. Labs C and D — Live orphan and controlled subreaper adoption

**Prediction:** after an intermediate parent exits, its grandchild can remain alive with a different PPID; a designated ancestor subreaper can adopt and eventually reap it.

**Setup:**

~~~text
Lab controller R: PR_SET_CHILD_SUBREAPER=1
   └─ intermediate parent P
          └─ grandchild G waits on a controlled pipe

P publishes G's real PID and exits (17).
R waits for P, then reads G's PPID and State from /proc.
R releases G over the pipe.
G reports its new PPID and exits (19).
R waits for adopted G and confirms status.
~~~ 

The lab uses a **known local subreaper** specifically to prevent abandoned grandchildren being left to an uncontrolled namespace-init policy on the runner. C emphasizes “living orphan is not zombie”; D emphasizes the subreaper's explicit wait responsibility. Both use the same well-contained kernel mechanism with different interpretation.

**Correct inference:** when the middle process exits, its child may continue in `S` while waiting for the release byte and should now report the lab controller as PPID. **Alternative:** without an eligible subreaper, namespace init would be the adopter; real systems may have different subreaper ancestry. **Verification:** parent exit, new PPID, live child state, reaper's successful `waitpid`. **Rollback:** both descendants exit and are collected; no host PID 1 manipulation.

## 27. Lab E — Three child exits, SIGCHLD notification, drain loop

**Prediction:** three children exiting can be reaped correctly by a loop even if the number of SIGCHLD handler notifications is less than the number of completions.

**Setup:** three disposable children block on a shared pipe; the parent releases them by closing the writer, causing EOF, then drains `waitpid(-1, WNOHANG)`. A minimal signal handler increments a `sig_atomic_t` notification counter without invoking unsafe formatting or heap functions. Parent code records the statuses and verifies `ECHILD` afterward.

**Expected evidence classes:**

- Number of created/terminated children: exactly three.
- All exit codes independently matched and reaped: 40, 41 and 42.
- SIGCHLD handler notification count: **observed, not presumed equal to 3**.
- Final nonblocking wait: `-1 / ECHILD` after all child statuses consumed.

**Negative case:** an implementation that only calls `waitpid` once per SIGCHLD notification can leave an exited child behind after signals coalesce. **Engineering judgment:** implement a draining loop and ownership map, not a 1:1 notification assumption.

## 28. Lab F — WNOWAIT really leaves the child waitable

**Prediction:** `waitid(P_PID, child, ..., WEXITED | WNOWAIT)` reports the child's exit 33 but leaves it waitable; a later `waitpid` consumes it, and another wait returns `ECHILD`.

**Setup:** a single short-lived child calls `_exit(33)`. The parent peeks with `waitid`, prints `si_pid`/`si_status`, inspects its `Z` state, then performs final `waitpid`.

**Misconception:** “If `waitid` successfully reported exit, it has necessarily reaped the child.” False when using `WNOWAIT`.

**Alternative:** older/incompatible environments might not support the option or may impose restrictions; a failed actual invocation is **blocked/failed evidence**, not proof of success. **Verification:** child remains `Z` after peek, returns exit 33 on final wait and then yields `ECHILD`.

## 29. Lab G — Optional PID namespace without host privilege changes

**Prediction:** when user and PID namespaces are permitted, a new disposable namespace can start a process visible as local PID 1, create a child, and reap it without affecting host PID 1.

**Protocol:** the runner attempts a bounded `unshare --user --map-root-user --pid --fork --mount-proc` command, prints the namespace-local PID and `NSpid` where observable, launches one short-lived child, waits, and exits.

**Possible results:**

- **Runtime verified:** namespace creation succeeds; actual PID 1, child and wait output captured.
- **Blocked:** `unshare` unavailable or policy denies creating namespaces (for example `EPERM`). Preserve the actual error and do not assert runtime namespace semantics.
- **Failed:** unexpected result not explained by an explicit policy restriction; investigate rather than claiming success.

The lab **does not send SIGKILL to the host's PID 1** and does not deliberately terminate a live container init with active unowned work. Namespace-init exit consequences remain source-documented unless a separately justified isolated experiment captures them.

## 30. Lab H — Zombie count versus native-thread count

**Prediction:** three exited, unreaped children and three additional pthread workers represent different kinds of task/process growth.

**Setup:** the parent forks three children that exit with distinct codes (50–52) and temporarily remain `Z`. It also creates three native pthreads waiting on a pipe. During the bounded observation window it counts entries in `/proc/self/task` and records the three child's separate PIDs, PPIDs and states. It then releases and joins the pthreads and reaps all three children.

~~~text
Illustrative classification:
Parent process:      PID 500, 4 native threads including the leader
Exited child PIDs:   501, 502, 503, each Z until waited
waitpid() responsibility: parent owns child termination records
pthread_join():      joins native workers inside parent process
~~~ 

**Do not equate `pthread_join` with `waitpid`.** They discharge different ownership contracts. **Negative case:** a tool counting tasks rather than processes can present a superficially similar increase. **Staff decision:** choose process-child wait evidence and per-TID procfs evidence before recommending reaper or thread-pool changes.

## 31. Differential diagnosis for service incidents

### Case A: zombie count grows while readiness remains green

**Observed:** increasing `Z` entries with same PPID, service still accepts health requests. **Hypotheses:** missed SIGCHLD drain, child-process launcher leak, parent stuck in unrelated work, changed SIGCHLD disposition, or observation scope error. **Discriminating probe:** confirm parent-owned child PIDs/starttimes, actual state, child exit timestamps, parent's wait behavior and process creation rates. **Do not assume:** insufficient RAM or missing CPU.

### Case B: child PPID changes to 1

**Observed:** living child's PPID becomes namespace PID 1. **Hypotheses:** original parent exited, child subreaper ancestry differs, launch topology changed. **Probe:** current `State` and namespace PPID timeline; supervisor logs. **Do not assume:** the child became a zombie or was killed.

### Case C: signal was sent to a zombie but its row persists

**Observed:** `SIGKILL` request did not eliminate `Z`. **Mechanism:** already-exited child still needs eligible parent wait. **Remediation:** fix the owning parent/reaper; escalating signals against the zombie cannot resume it.

### Case D: container exits and all remaining namespace processes disappear

**Hypotheses:** namespace init terminated; runtime shutdown policy killed descendants; another supervisor used group/cgroup cleanup. **Probe:** exact container/PID namespace identity, init exit status, runtime events and kernel context. **Do not conclude:** an in-flight request drained correctly.

### Case E: growing thread count is reported as child process leak

**Probe:** distinguish `ps -T` / `Threads` / `/proc/<tgid>/task` entries from independent child process PIDs and reaping events. **Remediation:** investigate thread lifecycle only if the growth is real, sustained and unwarranted.

### Case F: a shell supervisor exits and helper remains alive

**Hypotheses:** wrapper failed to forward shutdown/parent wait; helper was reparented to subreaper or namespace init. **Probe:** actual PPID changes, PGID/SID, wrapper exit, adoption and child status. **Avoid:** broad kill(-1) or an unknown process group.

Each case requires **at least two independent observations** (one kernel/task ownership and one historical/application/supervisor timeline) before identifying a root cause.

## 32. Remediation trade-offs and a production-safe plan

Do not start with “install tini everywhere.” Start with ownership evidence.

1. **Scope the incident:** environment, namespace, instance, UTC timestamp, trend and request impact. A rising `Z` count on one node does not prove the gateway produced the children.
2. **Identify the responsible parent:** PID, PPID, process starttime, executable, command line, container identity, child creation mechanism, correct namespace.
3. **Characterize lifecycle:** which children exited, which remain waitable, which SIGCHLD policy is installed, whether a wait loop drains statuses, and whether the claimed count includes native threads.
4. **Find the actual implementation owner:** JVM native process launch API, external shell wrapper, init/subreaper, systemd unit, container runtime or another daemon. Avoid a cross-layer fix.
5. **Choose a minimal reversible change:** correct the wait/drain loop if it is the proven defect; add init/reaper only if descendant ownership requires one; coordinate signal forwarding and status propagation.
6. **Verify effects under bounded fault injection:** 1–3 safe helpers, normal and abnormal exit, original and adopted parent, stop request and deadline, each with cleanup checks.
7. **Capture before/after evidence:** child launch/exit rates, zombie counts, process/thread distinction, supervisor status, latency/availability, and any operational side effect.

**Pitfalls:** restarting a leaking parent can hide the source while dropping in-flight work; a naive reap-all loop may consume another subsystem's child statuses; a new init wrapper can break signal delivery; poorly scoped kill commands can terminate unrelated workloads.

**Staff communication:** describe the suspected ownership defect, specific observed child population, which exit statuses were or were not collected, whether a subreaper/namespace boundary applies, and the next discriminating safe action. Do not call a source-inspected topology “runtime proven.”

## 33. Independent mastery exercises — demonstrate, don't memorize

Explain these without consulting the answer guide:

1. A child calls `_exit(7)` and appears `Z`. Which resources can it still use? What event removes the status record?
2. Parent never waits and remains alive. Why can persistent zombies accumulate even while its readiness endpoint works?
3. Contrast a living orphan with a zombie; give one sequence that produces each.
4. Why doesn't `SIGKILL` “reap a zombie”? What should an operator investigate instead?
5. Show the exact return values of `waitpid(-1,WNOHANG)` for a completed child, an unmatched but living child, and no eligible children.
6. What does `waitid(WNOWAIT)` establish? What remains for the parent to do?
7. Why does SIGCHLD not guarantee one notification per exit? Design a correct drain loop.
8. Compare default SIGCHLD disposition with explicitly setting `SIG_IGN` and `SA_NOCLDWAIT`.
9. Draw an ancestor subreaper hierarchy where an orphan is adopted by a PID other than 1; explain when that process can wait for the adopted child.
10. Which subreaper attribute survives `execve` and which is *not* inherited by `fork`?
11. Explain why namespace PID 1 can have different signal-handling semantics and what happens to the namespace when it exits.
12. A process's `PPID` changed from 700 to 1, and its `State` remained `S`. What does that prove? What remains uncertain?
13. A JVM reports 400 native threads but no `Z` children. Can a reaping fix explain the thread count? What other evidence is needed?
14. A dashboard reports 40 more “processes” without a clear metric definition. Design a discriminating observability query.
15. Why is `waitpid(-1)` not automatically the right API to install in a library used by multiple process launchers?
16. Design a safe, reversible PetClinic Gateway investigation if the container shows persistent `Z`; specify source SHA, Config Server revision, namespace mapping, launcher, child status and rollback.
17. Give a 45-second incident-commander briefing and a five-minute platform-engineer explanation for “zombie count grows 10/minute but HTTP 200 and CPU normal.”
18. Distinguish source-inspected, lab-verified and blocked namespace evidence without attributing lab observations to Java.

### Assessment rubric

| Dimension | Introductory familiarity | Senior/Staff independent performance |
|---|---|---|
| Lifecycle | Defines zombie | Predicts exit → retained status → wait/reap, including auto-reap exceptions |
| Ownership | Reads PPID | Explains reparenting, nearest subreaper and namespace init |
| Kernel interfaces | Calls `waitpid` | Handles EINTR, WNOHANG, ECHILD, WNOWAIT and notification races |
| Signal semantics | Recognizes SIGCHLD | Explains coalescing and safe drain without unsafe handlers |
| Namespace boundary | Knows container PID1 | Distinguishes host/namespace PID1, signal rules and init exit consequences |
| Diagnostics | Counts tasks | Separates zombies, live orphans, subprocess leaks and native threads |
| Operational safety | Uses kill -9 | Owns bounded children, verifies cleanup and plans a reversible experiment |
| Leadership | States an assumption | Communicates provenance, competing hypotheses, blast radius and mitigation rationale |

A passing TypeScript build or a successful illustrative simulation does not establish an engineer's ability to debug a production lifecycle incident.

## 34. Worked answer guide and knowledge freeze

The underlying answers follow one principle: **creation and execution, exit, retained status, adoption and reaping are independent lifecycle concerns**.

- **Zombie:** an already-exited child with waitable status; no ordinary user instruction execution. Responsible parent/reaper must collect; SIGKILL cannot substitute for wait.
- **Orphan:** original parent exited; living child can continue, and kernel assigns a new adopter. PPID alone says neither `Z` nor `R/S`.
- **wait:** positive result identifies an eligible child transition; `WNOHANG=0` means no reportable change now; `ECHILD` means no matching waitable children.
- **WNOWAIT:** observation without consumption; final reap still required.
- **SIGCHLD:** notification may coalesce; main loop must drain every matching status with safe synchronization and correct ownership.
- **Subreaper:** adopts qualifying orphaned descendants; attribute persists across exec, not inherited by ordinary fork/clone.
- **PID namespace:** same task can have different PIDs; namespace PID1 has special roles and signal rules; when namespace init exits, remaining namespace processes are killed by kernel.
- **JVM:** native threads within one TGID differ from independent processes created using process APIs. Measuring one does not establish the other.
- **Production:** use correlated process/namespace/launcher and supervisor evidence before implementing reaping or changing Java.

**Freeze checkpoint:** Part 1.1.5 remains a Linux child-lifecycle lesson. It does not reclassify PetClinic as runtime verified, and it does not introduce a systemd service. The next part, **1.1.6 — systemd Supervision, Units and Restart Semantics**, will examine how host service managers express and enforce restart and supervision policy. Detailed container PID1/entrypoint patterns will be revisited in Cluster 2.2.

---

### Sources and reproducibility

- [Authoritative Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md), Part 1.1.5 scope.
- [Controlled laboratory source](../../../labs/1.1.5/lifecycle_lab.c), [bounded runner](../../../labs/1.1.5/run-local.sh) and [optional namespace probe](../../../labs/1.1.5/namespace-probe.sh).
- [Part 1.1.5 actual evidence](../../../evidence/cluster-1-1/part-1-1-5/EXECUTION_EVIDENCE_V1.md) — actual runtime capture, environment, safety and blocked status.
- [PetClinic baseline](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9) — source-inspected only.
- [waitpid(2) / waitid(2)](https://man7.org/linux/man-pages/man2/waitpid.2.html); [signal(7)](https://man7.org/linux/man-pages/man7/signal.7.html); [PR_SET_CHILD_SUBREAPER(2)](https://man7.org/linux/man-pages/man2/PR_SET_CHILD_SUBREAPER.2const.html); [pid_namespaces(7)](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html); [proc_pid_status(5)](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html).

The diagrams and sample PIDs in this manuscript are labeled conceptual. Only outputs in the evidence record, captured from the committed experiments or independently run CI, may be described as observed.
