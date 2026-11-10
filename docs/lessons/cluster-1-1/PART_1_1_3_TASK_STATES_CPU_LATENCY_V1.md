# Part 1.1.3 — Runnable, Sleeping and Blocked: CPU Time versus Latency

> **Academy V0.7 · Cluster 1.1 / Chapter C01 · Part 1.1.3.** The exact Cluster 1.1 blueprint is the scope contract. **Evidence discipline:** standalone C experiments actually executed on isolated Debian/Linux; the Spring PetClinic API Gateway remains **source-inspected, not built or run**. Illustrative timelines and interactive simulations are explicitly conceptual. The [laboratory evidence record](../../../evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md) stores environment, measurements, limitations and reproducible source. Authored content does not certify learner mastery.

## 1. The deceptively healthy gateway

An API gateway process exists, its readiness probe is green, and its host CPU utilization is 4%. Yet a customer reports that the “My Pets” page takes three seconds. An engineer says: “The CPU is idle; the gateway is healthy; this must be the browser.” Another sees a CPU-bound task on the same host and says: “All response latency must be CPU pressure.”

Neither inference follows.

**Central engineering question:** What execution state is the *specific kernel task* in; how much time did it spend on CPU versus runnable versus waiting for events; which application request depended on that task; and what evidence distinguishes CPU scheduling, blocking, application queueing and downstream latency?

~~~text
One hypothetical request — causal ownership, not captured PetClinic timing
Browser → Gateway → route / service lookup → Customers / Visits → response
             |
             ├── CPU work: parse, route, serialize, TLS, application code
             ├── runnable queue: eligible for CPU but not executing
             ├── I/O/event wait: cannot proceed until data arrives
             ├── lock / bounded pool / queue: application-level wait
             └── downstream service: may be executing or waiting elsewhere

Request wall time ≠ one thread's CPU time ≠ whole host's %CPU
~~~

**Guiding question:** If a task consumed only 0.03 milliseconds of CPU over 220 milliseconds of elapsed time, is it broken? Not necessarily: it may be waiting appropriately, waiting unexpectedly, or not on the request's critical path at all. A timestamped state observation and an application trace can differentiate these, not the CPU figure alone.

**Exit criteria:** explain R/S/D/T/t/Z accurately, construct a running/runnable/waiting timeline, observe CPU and context-switch counters safely, separate task state from request duration, diagnose a contested CPU versus event-wait case using two independent signals, and acknowledge all remaining uncertainties.

## 2. Start with the identity model inherited from 1.1.2

Linux schedules **tasks**. A single process (thread group/TGID) can have many native threads (each with its own Linux TID) at different execution states and CPU consumption rates. A parent/child PID graph is *not* a scheduler state graph: PID/PPID tell us identity and ancestry; task state says something about current eligibility for execution or waiting.

- **Process-level sample:** an aggregate over the task group or the state of its leader, depending on tool and interface.
- **Thread-level sample:** a specific schedulable TID, potentially more diagnostic for JVM internal threads.
- **Request-level sample:** an application execution or trace span that can cross multiple threads, machines, queues and async callbacks.

**Important:** do not assume one HTTP request owns one native thread throughout its lifetime. Spring Cloud Gateway uses a reactive stack, and a route awaiting an upstream response may be managed by event-loop callbacks. Conversely, blocking operations can still occur in reactive systems. We cannot infer the actual PetClinic execution path without running and tracing that system.

Use \`ps -T -p <pid>\` to expand the thread view, correlate a TID with \`/proc/<tgid>/task/<tid>/\`, and only then reason about that task's CPU state.

## 3. A task's eligibility and execution are two different concepts

A task with work to perform can be **runnable**—eligible to execute once selected—or **running**—currently executing instructions on a CPU. If there are more runnable tasks than CPU execution opportunities, some tasks must wait their turn.

~~~text
                wake / becomes eligible
 WAITING (not runnable) ───────────────→ RUNNABLE
      ▲                                    │
      │ timer, socket, lock waits          │ selected by scheduler
      │                                    ▼
      └──────────── block / sleep ───── RUNNING
                                           │
                                           └── preempted / yields → RUNNABLE
~~~

This is a *pedagogical* transition model, not a full depiction of kernel \`task_struct\` internals or the exact set of scheduling classes and flags.

**Why R is easy to misread:** tools often display a single \`R\` code for a task that is currently executing **or** ready to execute. A snapshot that sees \`R\` does not establish which CPU it used, how long it ran, whether it was being preempted, or how long it previously waited in a queue.

A runnable task may have low accumulated CPU time precisely because it has been waiting for CPU access. Conversely, a running task on an otherwise available core may accumulate CPU time rapidly with little scheduler contention.

**Negative case:** “\`R\` means the task has been burning CPU since the last snapshot.” False: \`R\` is an instantaneous state class; counters sampled across an interval establish a different type of evidence.

## 4. The observable Linux state vocabulary: R, S, D, T, t, Z

The following are user-visible **procfs/ps state codes**, not a complete internal scheduler state-machine specification. Definitions and availability can vary across kernel versions.

| State | Meaning in a simplified external observation | Strongest warranted inference | Cannot prove |
|---|---|---|---|
| **R** | Running or runnable | Task is eligible for CPU execution at snapshot | That it was physically executing at that instant or for an entire interval |
| **S** | Interruptible sleeping | Task waits for an event, timer or condition | Device fault, application deadlock or unhealthy service |
| **D** | Uninterruptible sleep | Task is in an uninterruptible wait at snapshot | It will never return; an immediate signal can necessarily terminate it |
| **T** | Stopped | Task stopped by job control/stop signal | The application crashed or is gone |
| **t** | Tracing stop | Task is stopped for tracing | The task is using CPU |
| **Z** | Zombie | Exited task retaining a waitable process record | Live application code still handles requests |

Some Linux versions/tools also report other codes such as **I** for idle kernel threads; \`ps STAT\` may add *modifiers* (for example \`l\` = multithreaded, \`+\` = foreground process group, \`<\` = high priority, \`N\` = low priority) after the principal state letter.

**Boundary:** the chapter on signals/PID 1/zombies will explain stop and reaping mechanisms in depth. Here \`T/t/Z\` are recognition vocabulary to avoid conflating “not running” with “waiting for an HTTP response.”

**Important:** \`D\` frequently appears during some kernel waits including storage-related paths, but it is not synonymous with “disk failure.” It can be transient; the program may eventually resume. The kernel might defer normal signal handling until the wait can complete. A pending fatal signal is not a guarantee of an immediate observable exit. Never force a kernel-uninterruptible condition merely as a teaching demonstration.

## 5. Interruptible sleep is not automatically a defect

Why would a healthy task enter \`S\`? Because busy-polling a timer or socket when there is no new work wastes CPU. A kernel-mediated wait permits the CPU to execute other eligible tasks until an event, timeout, or relevant wake-up condition occurs.

Examples include:

- \`nanosleep()\` waiting for a deadline.
- Blocking \`read()\` on an empty pipe.
- A blocking socket read awaiting bytes.
- A thread waiting on a condition variable.
- A server thread waiting for a queued request.

**Mechanism:** a task registers or participates in an appropriate wait condition, changes state so it is no longer eligible for normal CPU dispatch, and later becomes runnable when awakened. Exact wait-queue and lock implementation is API/kernel dependent.

**Application distinction:** “Thread is sleeping” and “HTTP request is waiting” describe different layers. A truly nonblocking gateway request may be awaiting a network event while its event-loop thread is available to process *other* callbacks. A blocking thread may be directly tied to a pending request. Both can involve low thread CPU time.

**Observed negative case:** the controlled timer experiment waited 480.11 ms with only 0.03 ms of CPU. This is expected, not a performance failure.

## 6. Uninterruptible sleep: diagnose carefully, do not dramatize

A \`D\` snapshot indicates the task is in a special kernel wait class traditionally described as uninterruptible sleep. Such waits can be used to preserve kernel invariants and coordinate operations that must not respond to a signal at arbitrary points.

~~~text
Illustrative sequence only (D was not induced in the lab):
User code → syscall → kernel waits for needed condition
                        |
                        ├─ process exists
                        ├─ task not runnable for normal work
                        └─ wakes when condition is satisfied
                                |
                                └─ normal execution can resume
~~~

**What we can infer:** inspect wait channel/stack if available, storage/network context, elapsed time and whether multiple tasks show related symptoms. **What we cannot infer:** a permanent deadlock or broken device solely from \`D\`. The code may transition out rapidly.

Uninterruptible tasks can contribute to Linux load-average accounting, so a host can show elevated load even while CPU utilization is modest. That is **not** a claim that every load-average unit is a CPU-run-queue entry or that all Linux builds calculate the metric identically.

**Safety:** never attempt to create persistent uninterruptible waits on shared hosts. Lab coverage deliberately uses safe interruptible timer/pipe waits, and \`D\` is taught through reasoned analysis and documented interfaces.

## 7. Wall-clock time, task CPU time, and the clocks behind them

Elapsed time is measured against a clock advancing as the world progresses—often \`CLOCK_MONOTONIC\` for durations. **Thread CPU time** counts processor execution attributable to the thread, conceptually including user-space and kernel-space execution on its behalf. It ordinarily does not count time spent asleep or runnable-but-not-selected.

~~~text
Example 500 ms elapsed interval (conceptual):
     CPU executing: 150 ms
     runnable wait:  120 ms
     event/lock wait: 230 ms
     --------------------------------
     wall elapsed:    500 ms

CPU clock: ~150 ms
Wall clock: 500 ms
Remaining 350 ms cannot be attributed without further measurements.
~~~

Do not mechanically compute “run-queue delay = wall − CPU.” That difference also includes sleep, I/O, locks, application queues, time not assigned to the task and measurement effects. Indeed, an async HTTP request can outlive any one thread's involvement.

For Linux C: \`clock_gettime(CLOCK_THREAD_CPUTIME_ID)\` and \`clock_gettime(CLOCK_MONOTONIC)\` provide a useful pair. **User versus system CPU time** can additionally be read from \`getrusage(RUSAGE_THREAD)\` or appropriately interpreted \`/proc/.../stat\` utime/stime counters.

**Observation:** the lab's CPU-bound task consumed **486.02 ms CPU** during **486.09 ms wall**. The sleeping task consumed **0.03 ms CPU** during **480.11 ms wall**. These are empirical samples of disposable programs, not host or gateway performance budgets.

## 8. User-mode versus kernel-mode CPU execution

A task can accumulate CPU time while running instructions in **user mode** or while the kernel is executing on behalf of that task in **kernel mode**. These are CPU execution categories, not request/response categories.

A program parsing JSON may accumulate mostly user CPU time; a program making syscalls may accumulate kernel CPU time. But the act of waiting in a blocking syscall does **not** mean the task necessarily consumes kernel CPU throughout the wait.

| Metric | Source/meaning | Misinterpretation to avoid |
|---|---|---|
| \`utime\` | User-mode CPU ticks attributed to task (after conversion using \`CLK_TCK\`) | “Elapsed time executing Java bytecode only” |
| \`stime\` | Kernel-mode CPU ticks attributed to task | “Time spent waiting inside a syscall” |
| Thread CPU clock | Executing time for that task | “Time the HTTP request has existed” |
| Wall elapsed | Duration of the operation's observed interval | “CPU time of the gateway process” |

**Why sampling matters:** counters such as utime/stime accumulate over the life of the task; a meaningful rate requires a starting and ending sample from the **same task instance**, a measured time interval, valid tick conversion and namespace context. Some rapid, short tasks may be too brief for coarse-grained tick output even though higher-resolution clocks show nonzero CPU execution.

An x86 CPU's user/kernel mode transition is not itself the same as a scheduler context switch. A syscall can execute and return on the *same thread* without a switch to another thread.

## 9. Scheduling: conceptual run queues and execution opportunities

When a task wakes and is eligible to execute, the Linux scheduler decides *when and where* it gets CPU execution. Per-CPU scheduling structures, scheduling classes, CPU affinity, priority, available CPUs and policy can all matter. The exact internals depend on kernel version and configuration.

~~~text
One hypothetical CPU and three runnable tasks:
  Queue/eligible set: A, B, C
  CPU timeline:  | A | B | A | C | B | A | ...
                  ^ only the selected task executes on that CPU

On a second CPU, another eligible task could run concurrently.
Sleeping tasks are not competitors for CPU while asleep.
~~~

This is a **teaching model**, not a claim that Linux's scheduler follows a literal FIFO queue or fixed round-robin timeslice for ordinary tasks. Contemporary Linux fair scheduling has evolved; some versions include EEVDF-related selection mechanisms. Which policy and exact statistics apply must be inspected on the target host. Do not teach an outdated universal claim that all normal tasks are chosen by one static time-slice algorithm.

**Causal implication:** if more runnable work competes for a constrained CPU, each task can accumulate runnable waiting. A task can remain in \`R\` but make limited execution progress. If it blocks, it stops competing for CPU until awakened.

## 10. Priority, affinity and task count: constraints, not diagnoses

A priority or \`nice\` value can influence CPU scheduling under relevant scheduling policies; it does not imply an individual task will execute at a fixed deadline. CPU affinity restricts eligible execution CPUs; pinning two busy workers to one allowed CPU makes a bounded contention experiment easier to reason about.

**Measured contention lab:**

~~~text
contention affinity_cpu=0 workers=2 duration_limit_ms=500
contended-B wall_ms=450.00 cpu_ms=224.97 involuntary_delta=54
contended-A wall_ms=450.00 cpu_ms=230.50 involuntary_delta=56
~~~

Both workers performed CPU work for a ~450 ms *wall deadline* on one allowed CPU, so each accumulated substantially less thread CPU time than wall time. Their involuntary context switches rose markedly. This is **consistent with CPU contention** in this controlled environment; the exact shares and switch counts are not guaranteed across kernels or runs.

**Negative case:** a machine may have 100 mostly sleeping threads and very little CPU contention. A machine may also have just two CPU-bound tasks pinned to one core, creating contention even if total host CPU utilization appears modest because other cores are idle.

**Important:** the experiment changes only its child tasks' CPU affinity, not host-global scheduler tuning. It does not measure cgroup throttling and must not be cited as proof that PetClinic needs more CPU.

## 11. Voluntary and involuntary context switches

A **context switch** means the scheduler stops executing one task and switches to another execution context (or transitions through idle). Linux accounting often distinguishes:

- **Voluntary:** a task yields/blocks/waits rather than continuing execution at that moment.
- **Involuntary:** it is preempted or otherwise switched out despite being able to continue.

\`/proc/<pid>/status\` and \`getrusage\` expose cumulative voluntary and nonvoluntary context-switch counts for relevant task scope. A single counter does not tell you what the wait condition was, whether the task was healthy, or whether a request was slow.

**Our measurements:**

| Task | Voluntary switches (delta) | Involuntary switches (delta) |
|---|---:|---:|
| CPU-bound loop | 0 | 2 |
| Timer sleep | 1 | 0 |
| Pipe wait | 1 | 0 |
| Pinned contended worker A | 0 | 56 |
| Pinned contended worker B | 0 | 54 |

**Interpretation:** those deltas support the causal lab design. **Counterexample:** a blocking program could briefly consume significant CPU just before it waits; a count of one voluntary switch would not describe the whole workload. A context-switch rate alone is not a service SLO. Very high switching can add overhead, but quantifying the overhead requires a separate workload-specific experiment.

## 12. A runnable-but-waiting task versus a sleeping task

Two tasks might have similarly low measured CPU consumption but completely different explanations:

~~~text
Case 1: Runnable contention
   Task A: runnable -------- executing ---- runnable ---- executing
   Task B: executing ---- runnable -------- executing ---- ...
   Both want CPU; one waits for an execution opportunity.

Case 2: Event sleep
   Task A: executes → blocks on pipe .......... event arrives → runnable
   No CPU requested during most of the wait.
~~~

A runnable queue wait metric can help distinguish them if supported. A blocking syscall, wait channel or stack can help characterize event sleep. **Neither alone proves an HTTP request's critical path.**

**Strong investigation:** take time-aligned *per-thread* samples of state, CPU counters, scheduling counters and application trace spans. If the relevant task is often runnable with rising queue wait and moderate execution CPU, investigate CPU dispatch delay. If it is sleeping on a known event while trace spans show an upstream wait, investigate that dependency/event first. If the trace shows queueing before task dispatch, investigate application-level pool/event-loop ownership.

**Caveat:** sampling can miss short transitions. Collecting more samples improves temporal coverage but introduces observer overhead and does not turn a snapshot into a complete trace.

## 13. Wait channels: valuable clue, incomplete diagnosis

A kernel wait channel identifies a kernel function or location associated with why a sleeping task is waiting. \`ps -o wchan\` or \`/proc/<pid>/wchan\` may expose a symbol where permissions and kernel configuration permit.

A later read-only probe in our sandbox observed:

~~~text
State: S (sleeping)
voluntary_ctxt_switches: 3
nonvoluntary_ctxt_switches: 0
/proc/<pid>/schedstat: 1307690 0 3
/proc/<pid>/wchan: hrtimer_nanosleep
~~~

The \`hrtimer_nanosleep\` symbol is consistent with a timer-sleep demonstration. It **does not** show that a PetClinic request is waiting for a dependent service; it refers only to the observed task and time.

**Why wchan can be unavailable or misleading:** lack of symbol resolution, ptrace/procfs restrictions, a task running instead of sleeping, kernel version differences, or a race before the read. A single kernel function name rarely identifies an application-level cause; a blocked task's stack and correlated application spans may be needed.

**Boundaries:** kernel stack investigation, syscall-level tracing and eBPF/perf are deepened in later observability parts. This lesson uses safe read-only probes first.

## 14. /proc instrumentation: types of evidence, not a command collection

Different interfaces expose different kinds of evidence. Label each number before reasoning from it.

| Instrument | Data type / scope | Correct use | Limitation |
|---|---|---|---|
| \`ps -o stat,pcpu,time\` | instantaneous task-state sample + tool-derived utilization/CPU accounting | Look for candidates, compare at controlled intervals | \`%CPU\` formula and lifetime effects depend on tool |
| \`ps -T -p PID\` | per-native-thread snapshot | Distinguish leader from worker TIDs | Snapshot; can race with thread exit |
| \`top -H -p PID\` | repeated sampled per-thread display | Identify changing CPU use over observation windows | UI refresh interval, configuration and overhead |
| \`/proc/<pid>/stat\` | fields incl. state, utime, stime, starttime | Compute CPU deltas with \`CLK_TCK\` | \`comm\` in parentheses makes naive whitespace splitting unsafe |
| \`/proc/<pid>/status\` | state, thread counts and context-switch counters | Check per-task snapshot and counter changes | Permission, namespace and read timing |
| \`/proc/<tgid>/task/<tid>/\` | thread-specific procfs | Identify task-level differences | TID may disappear while inspected |
| \`/proc/<pid>/sched\` | scheduler-specific per-task report, if configured | Inspect hints and counters | Fields/config/version are not stable universal contracts |
| \`/proc/<pid>/schedstat\` | 3 cumulative scheduler statistics where enabled | Compare execution/queue-wait/slice deltas | A disabled statistic or zero does not prove absence of waiting |
| \`/proc/<pid>/wchan\` | current kernel wait symbol, if available | Characterize a sleeping wait | Not HTTP trace or complete root cause |
| \`/proc/loadavg\` | system aggregate moving averages and task counts | Observe broad host pressure context | Not CPU percentage, not process-local, not request latency |
| \`/proc/pressure/cpu\` | CPU pressure-stall aggregates, if supported | Corroborate aggregate CPU resource contention | Scope/availability and per-request attribution limited |

**Time-correlate everything:** include wall-clock timestamp, measurement interval, process starttime/boot and namespace context, command arguments and tool version. Do not divide cumulative task CPU time by an unrelated process lifetime or compare successive PIDs without establishing identity continuity.

## 15. Scheduler statistics: how to interpret /proc/<pid>/schedstat

Linux scheduler statistics (when enabled and meaningful for the inspected task) expose three values in \`/proc/<pid>/schedstat\`:

1. Cumulative time spent executing on CPU (nanoseconds).
2. Cumulative time spent runnable but waiting on a run queue (nanoseconds).
3. Number of scheduling slices / times run.

~~~text
Sample format only:
<execution_nanoseconds> <runnable_wait_nanoseconds> <run_count>
~~~

**The values are cumulative**, so diagnosing a 10-second window requires a baseline and a later sample of the same task. A counter of zero can mean no wait *or* disabled/unavailable accounting, inadequate observation resolution, or platform-specific behavior; confirm kernel configuration and cross-check independent signals.

**Do not overclaim:** runnable wait time is not the same as *all* off-CPU time; a socket wait after deliberately sleeping is not necessarily counted as runnable queue delay. \`/proc/<pid>/sched\` is more implementation-sensitive than the stable process state concepts; avoid relying on exact field names from a different kernel.

**Probe plan:** use two real samples with timestamps and a verified stable PID/starttime. Calculate deltas; then compare a CPU-bound and event-wait case. This particular lesson's committed lab records CPU clocks and context switches. It includes one read-only \`schedstat\` sample; it **does not** claim a complete time-correlated per-thread schedstat time-series.

## 16. Load average is not CPU utilization

Linux load average is a family of exponentially weighted system activity averages, often shown for 1, 5 and 15 minutes. Its underlying inputs include runnable tasks and certain uninterruptible waits; it is not “the fraction of CPU cycles being used.”

~~~text
Two conceptual cases:
A) 8 runnable CPU-bound tasks + 2 cores → CPU dispatch contention likely
B) many uninterruptibly waiting tasks + low CPU → load can be elevated
Both can affect load; neither follows from a percentage alone.
~~~

When capacity is many cores, a load average of 4 has a different practical interpretation than on one core. Restricted cpusets and quota can further complicate what “available CPU” means to a process. A system-wide value is not necessarily scoped to the same CPU allotment as a container.

**Actual sandbox context:** \`/proc/loadavg\` returned \`0.04 0.02 0.00 1/169 500\` during the experiment. This is a *host/kernel snapshot*, not evidence that task 459 consumed 4% CPU or that PetClinic had low latency. **Negative case:** don't use an unrelated host aggregate to explain a specific request without a causal chain.

## 17. CPU pressure signals without pretending they are a request trace

Pressure Stall Information (PSI) may expose CPU resource pressure through \`/proc/pressure/cpu\` (and in appropriate cgroup contexts). It estimates periods during which tasks were stalled for that resource. Availability, scope and metric semantics depend on kernel configuration and environment.

**Conceptual distinction:**

- CPU utilization: execution occupancy over a reference capacity/interval.
- Runnable queue wait: waiting while eligible to run.
- CPU PSI: aggregate pressure time according to documented PSI definitions.
- Application latency: end-to-end duration across services and execution contexts.

These are correlated in some incidents, but they are not interchangeable.

Our run tried to read \`/proc/pressure/cpu\` and did **not** capture a usable value, so this lesson does not invent a PSI percentage. It remains an **optional diagnostic** to capture on a host where available, paired with real CPU and request measurements.

**Boundary:** cgroup CPU quotas/throttling and capacity planning are the deeper subject of Part 1.1.14 and later container/Kubernetes phases. Do not assert that a PSI increase necessarily means a higher JVM request latency.

## 18. PetClinic Gateway: source-grounded latency attribution

The authoritative fork remains [\`fasiltadesse22/spring-petclinic-microservices@e8b747ab...\`](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9). The source declares Spring Boot services, a Spring Cloud Gateway edge and upstream Customers/Visits routes with discovery/configuration dependencies. **No PetClinic build, running JVM, live gateway request or measured route latency is claimed in this lesson.**

A hypothetical request analysis:

~~~text
HTTP request at browser
  → Gateway accepts request (async runtime behavior must be verified)
    → route selection / security / filters (CPU or external wait)
      → Eureka / DNS / configured upstream selection (network/config context)
        → Customers or Visits response (independent service timeline)
      ← upstream response
    ← mapping / serialization / send (CPU + socket backpressure)
  ← browser receives response
~~~

**Mechanism choices:** a Netty event-loop thread may process one phase, then be available to handle other work while an upstream request is pending. A worker doing accidental blocking I/O can instead stall other callbacks. An upstream service may be CPU-bound or waiting on a database. None of those possibilities can be selected by a host-global CPU metric alone.

**Verification design for the real gateway (deferred to Part 1.1.22 and later application tracing):** pin external Config Server revision and environment, establish real JVM PID+starttime, record native TID changes and per-thread CPU, correlate gateway spans with downstream Customers/Visits timing and request IDs, compare repeated request latency percentiles with CPU/queue/wait evidence, then inject a safe dependency delay under controlled load.

**Project-first decision:** PetClinic code remains untouched. A small isolated Linux lab proves task-state mechanisms more rigorously than injecting an unrelated controller into the application; the project source baseline is preserved.

## 19. Controlled lab protocol and environmental guardrails

Actual environment: Debian GNU/Linux 13 isolated container on Linux kernel 6.18.57 x86_64; GCC 14.2.0; Bash; procps-ng 4.0.4. The experiment was recorded on 2026-11-10 at 19:01:47 UTC. User ID 0 was observed **within the container only**; no host or production authority is implied.

The [checked-in lab](../../../labs/1.1.3/task_states.c) and [bounded runner](../../../labs/1.1.3/run-local.sh) are designed for an owned Linux system.

~~~bash
cd labs/1.1.3
bash run-local.sh
~~~

The runner compiles to a temporary owned directory, uses timeouts for separate process modes, executes at most two pinned CPU workers and three pthread workers, observes process/thread state read-only, waits for descendants and removes files. It does **not** alter system scheduler policy, global limits, cgroup settings, storage mounts or external services.

**Acceptance without overfitting:** verify lab exit code 0, names, qualitative CPU/wall relationships, state observations and cleaned child processes. Do not assert that PID 459 or an exact 0.03 ms CPU measurement must recur.

**Evidence protocol for every experiment:** prediction → setup → execution → observation → mechanism → alternative explanation → negative case → verification → engineering conclusion. The raw observations below are transcribed in the evidence record with explicit limits. Experiments blocked by affinity policy should be reported as blocked, not silently “passed.”

## 20. Lab A and B — CPU work versus timer sleep

**Prediction:** the CPU loop should accrue thread CPU time approaching wall time on an available core; timer sleep should accrue almost no CPU time.

**Setup:** \`CLOCK_MONOTONIC\` and \`CLOCK_THREAD_CPUTIME_ID\` before/after a bounded busy loop or \`nanosleep()\`. \`getrusage(RUSAGE_THREAD)\` supplies context-switch counts.

~~~text
cpu-bound pid=459 tid=459 wall_ms=486.09 cpu_ms=486.02 voluntary_delta=0 involuntary_delta=2
timer-sleep pid=461 tid=461 wall_ms=480.11 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

**Observed → explanation:** the CPU-bound program consumed almost an entire CPU interval, while the timer program spent its elapsed time waiting and barely executed. **Falsification:** repeated CPU loops with very little CPU time could suggest contention, affinity/quota effects or external interruption; a sleeping task with high CPU usage could be waking repeatedly or doing work between waits.

**Verification:** both modes returned success; lab prints independently measured wall and CPU metrics. **Engineering consequence:** a task's elapsed activity and CPU demand must be distinguished before interpreting gateway performance.

## 21. Lab C — Bounded runnable contention on one permitted CPU

**Prediction:** two CPU-bound tasks restricted to one CPU will each obtain only part of the available execution capacity while both are eligible, with involuntary switches observable.

**Setup:** \`sched_getaffinity\` finds one allowed CPU. Each of two child processes uses \`sched_setaffinity\` *only on itself*, performs a bounded ~450 ms busy loop, prints its thread CPU and wall clocks, and exits. The parent waits.

~~~text
contention affinity_cpu=0 workers=2 duration_limit_ms=500
contended-B pid=468 tid=468 wall_ms=450.00 cpu_ms=224.97 voluntary_delta=0 involuntary_delta=54
contended-A pid=467 tid=467 wall_ms=450.00 cpu_ms=230.50 voluntary_delta=0 involuntary_delta=56
~~~

**Interpretation:** both workers were CPU-demanding for the same elapsed interval, but neither received a full ~450 ms of CPU. The restriction makes CPU access competition a strong explanation. It does not mean that \`wall - cpu\` is *only* run-queue delay or that every scheduler will split time evenly.

**Alternative hypothesis:** CPU quota, host interference or scheduling class/priority differences can alter ratios; the experiment did not pin every host scheduling input. **Verification:** \`sched_setaffinity\` must succeed, both children must exit successfully and the runner must finish. **Rollback:** children terminate and any affinity restriction disappears with them; host policy is never modified.

## 22. Lab D and E — Pipe waiting and divergent native-thread states

**Prediction D:** a child blocked on an empty pipe makes no useful progress until its parent writes one byte, without continuous CPU demand.

~~~text
pipe-wait pid=464 tid=464 wall_ms=310.14 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

The child verified the byte, exited, and was reaped. The 310 ms interval is deliberate: it proves that *waiting* can dominate elapsed time without CPU use. A real reactive I/O path might release an event-loop thread rather than keep that thread blocked. This C experiment does not establish that the gateway calls blocking \`read()\`.

**Prediction E:** one native process with three worker threads can have one runnable worker and two sleeping workers at the same sample time.

~~~text
    PID    SPID STAT     TIME COMMAND
    469     469 Sl   00:00:00 task_states
    469     471 Rl   00:00:00 task_states
    469     472 Sl   00:00:00 task_states
    469     473 Sl   00:00:00 task_states

task 469: S (sleeping)
task 471: R (running)
task 472: S (sleeping)
task 473: S (sleeping)
thread-cpu   tid=471 wall_ms=420.00 cpu_ms=419.34
thread-sleep tid=472 wall_ms=520.11 cpu_ms=0.03
thread-pipe  tid=473 wall_ms=310.12 cpu_ms=0.02
~~~

**Interpretation:** the common PID 469 contained multiple TIDs with different task states, CPU demand and waiting reasons. The \`l\` in \`STAT\` is a modifier, not a separate scheduler state.

**Negative case:** per-thread states sampled before or after the timed window may differ; a process leader's state does not summarize workers. **Verification:** two read-only views (\`ps -T\`, \`/proc/.../task/.../status\`) and independently measured per-thread clocks agreed during this sampling interval. **Engineering conclusion:** target the individual Linux TID when diagnosing CPU or blocking, and correlate with JVM/native thread IDs rather than treating all threads as interchangeable.

## 23. Lab F — Equal elapsed duration, opposite execution cause

**Prediction:** two operations with a ~220 ms elapsed duration can display opposite CPU time profiles, defeating diagnosis from latency alone.

~~~text
response-cpu  pid=497 tid=497 wall_ms=220.00 cpu_ms=219.59 voluntary_delta=0 involuntary_delta=3
response-wait pid=499 tid=499 wall_ms=220.12 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

**Inference:** the CPU-driven operation spent almost the entire time executing; the waiting-driven operation spent almost the entire time sleeping. Both would look almost identical in a hypothetical elapsed-time-only chart.

**Scope statement:** these are simple single-task analogues, **not actual request/response network benchmarks**. They distinguish latency mechanisms at a primitive level; a production HTTP diagnosis must additionally measure application queueing, network/dependency spans and relevant native task state. A shared request wall time does not mean every stage on the critical path took that duration independently.

**Negative case:** a real request might use many threads and experience overlapping waits. Summing per-thread durations can double-count overlapping intervals. **Verification:** measured two independent clock types; no invented gateway telemetry.

## 24. A diagnostic decision ladder: two independent signals or no conclusion

Start with **impact and scope**: identify the slow endpoint/request and its timestamp, p50/p95/p99 baseline, specific instance, host/cgroup identity, trace span and recent changes. Then ask what is observed, which layer owns the symptom and how to falsify the favorite explanation.

### Case 1 — High latency, high CPU on a relevant thread

**Candidate:** CPU-bound request phase, event-loop starvation, contention or another runnable task. **Signals:** rising per-thread CPU delta; relevant application trace span and runnable/queue-wait samples. **Discriminator:** correlate a specific native thread with the critical path and inspect whether the target request was actively executing, queued or waiting downstream.

**Do not assume:** high *host* CPU automatically explains a specific route's latency. Another process could own the high CPU.

### Case 2 — High latency, low CPU, sleeping relevant thread

**Candidate:** blocking socket, condition variable, timer, slow upstream or application-level queue. **Signals:** task state S, low CPU delta, a wait channel if available, dependency span/queue timer. **Discriminator:** compare precise kernel wait evidence with the application's critical-path span. If the request is nonblocking, the event-loop thread might not be the blocked subject.

**Do not assume:** every \`S\` task is unhealthy, or that a backend is slow solely because a sleeping TID exists.

### Case 3 — High latency, low CPU for one task, rising runnable wait

**Candidate:** competing runnable work, restricted affinity/quota, scheduler policy. **Signals:** per-task scheduler queue-wait delta where valid, CPU pressure indicators and competing task CPU demand. **Discriminator:** use at least one independent capacity/affinity observation and cross-check counter support.

**Do not assume:** \`wall - CPU = runqueue\` without proving other off-CPU components are absent.

### Case 4 — High load, low CPU

**Candidate:** uninterruptible kernel wait, accounting scope mismatch, brief bursts or other system activity. **Signals:** sampled R/D task counts, host/cgroup scope, CPU execution and pressure data. **Discriminator:** isolate which tasks contribute and measure over comparable intervals.

**Do not assume:** load average is a percentage of CPU occupancy.

### Case 5 — Good CPU and state metrics, bad p99

**Candidate:** application queueing, a particular downstream dependency, retries, a cold cache, timeout, GC pause or request-path outlier. **Signals:** distributed trace spans, per-endpoint histograms, pool/queue metrics and JVM logs. **Discriminator:** check whether slow requests' critical paths overlap with the suspected delay and whether the culprit reproduces under controlled input.

**Staff-level communication:** “We observed X at time T on instance I. It supports explanation A, but B and C remain plausible because instrument Y is sampled/coarse. Probe Z should discriminate. We will not change CPU limits or restart the service until a reversible mitigation is justified.”

## 25. Measurement traps and trade-offs that defeat superficial investigations

- **Snapshot versus interval:** \`R\`/ \`S\` are observations at an instant; CPU/context-switch counters require comparable begin/end samples; request latency is a duration. Mixing these data types is a categorical error.
- **PID versus TID:** process-level CPU can hide one hot native worker and several sleeping workers; JVM thread names/IDs require verified native mapping.
- **CPU time versus capacity:** 200 ms of thread CPU accumulated over 200 ms is different from 200 ms over one second. Container CPU shares/quota and affinity can alter observed availability.
- **Load versus utilization:** a task uninterruptibly waiting can contribute to load without using CPU. A bursty workload may show a low long-term average while producing harmful tail latency.
- **Coarse resolution:** \`ps TIME\` and certain procfs fields may round short intervals; a zero display is not proof of zero execution.
- **Observer effect:** frequent \`top\`, \`strace\`, \`perf\` or sampling can add overhead; choose the least invasive probe with sufficient discrimination.
- **Negative evidence:** a task not observed in \`D\` across two samples might still have entered \`D\` between samples. A zero scheduler queue-wait field may reflect unavailable accounting.
- **Causal ownership:** a gateway could be healthy while Customers is slow; a Customers host could be CPU-idle while its DB query waits; request time and OS task time must be joined across the right trace boundaries.
- **Recovery trade-offs:** raising CPU quota helps only if CPU capacity is causally limiting. Increasing thread counts can worsen lock contention. Adding timeouts/retries can increase load on struggling upstreams. Preserve the application invariants and test rollback.

**An evidence-first engineer** does not optimize the most colorful graph. They identify the work on the critical path, distinguish executing versus runnable versus waiting, and choose a safe diagnostic that can falsify the current hypothesis.

## 26. Independent exercises and Senior/Staff mastery assessment

Answer these before consulting the answer guide. Do not rely on the interactive multiple-choice exercise alone.

1. A task repeatedly appears \`R\`, uses 12% of one CPU across the window and has low context switches. Can you conclude it was running continuously? What additional evidence would you need?
2. A JVM process has one CPU-burning thread and ten sleeping threads. Explain why process-level state and host CPU percentage cannot characterize all eleven.
3. A task waits 300 ms in a pipe read with 0.03 ms CPU. What does \`CLOCK_THREAD_CPUTIME_ID\` establish? What does it not establish about the user-facing request?
4. Two requests have the same 220 ms latency. One spends 219 ms CPU in a task; the other 0.03 ms. Give two root causes consistent with the second measurement and design one discriminating probe for each.
5. What makes a \`D\`-state diagnosis operationally risky? Explain why sending SIGKILL may not produce immediate observable exit while the task remains in the wait.
6. Explain why \`R\` does not mean *currently on CPU*. Draw a conceptual two-task, one-CPU scheduling timeline, then identify where a real Linux implementation may differ.
7. Interpret cumulative utime/stime and two \`schedstat\` samples. Which deltas support CPU execution, runnable waiting and running-count changes? What if the field is zero because statistics are not enabled?
8. Why can a system show high Linux load average with modest CPU use? How would you distinguish many runnable tasks from many uninterruptibly waiting tasks?
9. A teammate says “increase the JVM executor thread count to fix high p99.” Identify cases where this is irrelevant or harmful and request the minimum evidence before approving.
10. Compare one worker blocked on socket read, one reactive request waiting on callback, and one worker runnable but starved of CPU. Who owns the wait and which OS/application probes discriminate?
11. Explain the difference between voluntary and involuntary context switches. Why does neither count alone provide request SLO attribution?
12. Interpret a \`ps -T\` snapshot containing \`Rl\` and \`Sl\` rows under one PID. Which letter indicates state and which indicates a process attribute?
13. Challenge the statement “\`wall − CPU\` measures Linux run-queue wait time” with three counterexamples.
14. Design a production-safe, scoped investigation of slow PetClinic Gateway → Customers requests. Specify baseline SHA, trace context, native TID correlation, sampling interval, source of CPU and queue metrics, expected competing explanations, and rollback.
15. Give a **45-second incident commander briefing**, then a **five-minute platform-engineer explanation** for “green readiness, 4% CPU, p99 3s” without inventing unavailable evidence.

### Worked answer guide (causal essentials)

1. No: \`R\` includes runnable and executing, and snapshots miss transitions; inspect per-task CPU delta, valid queue wait/pressure, affinity, request trace and timing.
2. Linux thread-group ID refers to one process, but each native TID has an independent state/CPU accounting; use thread-specific procfs and JVM correlation.
3. The task spent negligible CPU; request attribution still requires proof that this task's wait was on the request's critical path and whether callbacks handled work elsewhere.
4. E.g., upstream network wait or application queue/lock wait; instrument corresponding spans, queue depth and task wait evidence.
5. Uninterruptible kernel waits may defer handling signals; observe wait, duration and kernel context; do not induce \`D\` or assume permanence.
6. Scheduler selects a runnable task for execution; task selection and contemporary fair scheduling differ from a naive FIFO model.
7. Subtract fields only across identical task instances and compatible counter support; zero or absent counters can invalidate that branch of reasoning.
8. Load counts runnable and certain uninterruptible tasks; inspect R/D populations, CPU execution and pressure in aligned scopes.
9. If bottleneck is slow Customers or a fixed pool/DB, more threads can increase concurrency/lock pressure without reducing critical-path waiting.
10. Blocking socket read can park one native thread; reactive callbacks can let event loop do other work; runnable starvation needs queue/capacity evidence.
11. A switch indicates task dispatch change, not precise application wait cause or duration.
12. First letter is state; \`l\` indicates multithreaded process.
13. Sleeping, I/O waits, lock waits, syscall delays, request thread hopping, measurement resolution.
14. Pin Config Server and source, capture request spans and relevant per-thread counters, compare controlled baseline; avoid production tuning without evidence.
15. Distinguish impact from inference, present measured facts, untested hypotheses, minimal next probe and reversible mitigation.

| Mastery dimension | Familiarity | Independent Senior/Staff performance |
|---|---|---|
| Kernel state | Names R/S/D | Explains eligibility, waiting semantics, tool modifiers and snapshot caveats |
| Scheduling | Knows “CPU contention” | Separates runnable wait, CPU execution and sleep; avoids policy overclaims |
| Measurement | Reads %CPU and TIME | Chooses clocks, per-thread intervals, supported counters and controlled provenance |
| Diagnosis | Blames CPU or I/O | Builds competing hypotheses using at least two independent signals |
| JVM/application | Counts threads | Correlates native TIDs and critical-path request spans without false 1:1 mapping |
| Safety | Runs scripts | Bounds affinity/workload, avoids D hangs, documents rollback and CI limitations |
| Communication | States metrics | Gives falsifiable, uncertainty-aware incident narrative and mitigation rationale |

**Completion is not independent learner mastery.** The academy can verify manuscript consistency, interactive rendering and safe laboratory execution. The learner must reproduce an experiment, explain counterexamples without hints and defend the diagnostic plan.

## 27. Freeze the conceptual checkpoint; handoff to Part 1.1.4

Keep the following causal model:

**Task identity tells you who exists. Task state says whether that task is eligible, running, waiting or terminated *at the sampled instant*. CPU-time counters measure execution over an interval. Application latency spans executing, runnable, waiting, queueing and communication across potentially multiple tasks and services.**

To diagnose high latency, first establish the request critical path and relevant task identity. Then collect time-correlated CPU execution, eligibility/wait evidence and application/dependency timing. Never infer a complete cause from a single percentage, state letter or load average.

Next is **Part 1.1.4 — Signals, termination and observable exit outcomes**. That part owns the distinction between a task receiving a signal, delivery, handler behavior, controlled termination and exit evidence. **No Part 1.1.4 manuscript or completed status is created in V0.7.**

---

## Source, reproducibility and boundaries

- [Authoritative Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) — exact Part 1.1.3 scope.
- [Part 1.1.1 prerequisite](PART_1_1_1_LINUX_EXECUTION_V1.md) and [Part 1.1.2 prerequisite](PART_1_1_2_PROCESS_IDENTITY_V1.md).
- [Part 1.1.3 evidence record](../../../evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md), [C source](../../../labs/1.1.3/task_states.c) and [bounded runner](../../../labs/1.1.3/run-local.sh).
- [PetClinic fork pinned baseline](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9) — inspected, not executed.
- Linux [\`/proc/<pid>/stat\` documented states](https://man7.org/linux/man-pages/man5/proc_pid_stat.5.html), [kernel scheduler statistics](https://www.kernel.org/doc/html/latest/scheduler/sched-stats.html), [kernel procfs documentation](https://docs.kernel.org/filesystems/proc.html).

**All code blocks with task/CPU timelines are either labeled conceptual or rooted in the isolated lab.** No PetClinic runtime measurements, D-state injection, PID 1 experiment, cgroup throttling observations or learner certification is claimed.
