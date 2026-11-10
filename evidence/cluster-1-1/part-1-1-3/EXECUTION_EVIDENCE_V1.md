# Part 1.1.3 — Task states, CPU accounting and latency: bounded runtime evidence V1

**Status:** runtime-verified **standalone Linux C laboratory**; PetClinic remains *source-inspected only*. All specific PID values, CPU durations and \`ps\` samples below come from one disposable environment and must not be advertised as universal thresholds.

## Provenance and safety

- **Executed:** 2026-11-10 19:01:47 UTC.
- **Kernel:** Linux **6.18.57**, x86_64. **Compiler:** GCC 14.2.0, flags \`-std=c11 -Wall -Wextra -Werror -O0 -pthread\`. **Process toolkit:** procps-ng 4.0.4. **Clock ticks:** \`getconf CLK_TCK = 100\`.
- **Environment:** Debian GNU/Linux 13 isolated container; UID 0 **inside container**, not production root. Host scheduler configuration, cgroup CPU quota, CPU topology beyond allowed affinity, and namespace ancestry are not independently pinned.
- **Source:** [task_states.c](../../../labs/1.1.3/task_states.c), [bounded run-local.sh](../../../labs/1.1.3/run-local.sh). Temporary directory removed at exit. No cloud resources or external network, production work, privileged tuning, fork bombs, persistent orphans, or intentionally induced D state.
- **PetClinic:** fork \`fasiltadesse22/spring-petclinic-microservices\` at \`e8b747ab522721076cacb5cf688eb8a54ba8c5c9\`. No build, gateway launch, request sampling or source modifications.

## Experiment A: CPU-bound loop

**Prediction:** a single busy task will accumulate approximately as much thread CPU time as wall-clock elapsed time when a CPU is available, with some involuntary context switching possible.

**Actual:**
~~~text
cpu-bound pid=459 tid=459 wall_ms=486.09 cpu_ms=486.02 voluntary_delta=0 involuntary_delta=2
~~~

**Interpretation:** ~486 ms of CPU execution in ~486 ms elapsed supports a predominantly CPU-running workload. The single observed sample does *not* establish a sustained production CPU saturation condition, nor prove every \`R\` snapshot corresponds to CPU execution. **Negative case:** affinity restrictions, oversubscription and quotas can make CPU time substantially less than wall time. **Verification:** measured with \`CLOCK_MONOTONIC\`, \`CLOCK_THREAD_CPUTIME_ID\` and \`getrusage(RUSAGE_THREAD)\`. The compiled code has a bounded monotonic deadline.

## Experiment B: interruptible timer sleep

**Prediction:** waiting for a timer consumes elapsed time with almost no task CPU execution and commonly appears in \`S\` state.

**Actual:**
~~~text
timer-sleep pid=461 tid=461 wall_ms=480.11 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

**Interpretation:** a sleeping task can exist, make no application progress for this period, and spend essentially no CPU time. Here waiting was intentional; no evidence of a failed I/O device. **Negative case:** sleeping threads are not automatically unhealthy. **Verification:** timer deadline and per-thread CPU clock measured independently.

## Experiment C: event/pipe wait

**Prediction:** a child reading an empty pipe will wait for the writer, using very little CPU even though the operation's elapsed time grows.

**Actual:**
~~~text
pipe-wait pid=464 tid=464 wall_ms=310.14 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

**Interpretation:** the child was prevented from completing its \`read\` until its parent wrote a token. A blocked syscall can hold a request context **if an application designs it that way**; this lab does not measure a real HTTP request. **Negative case:** asynchronous nonblocking I/O can register interest without tying up one native thread for the whole wait. **Verification:** parent wrote a single token, child checked byte and exit status, parent reaped child.

## Experiment D: two runnable workers contend for one allowed CPU

**Prediction:** two small busy-loop processes voluntarily constrained to one allowed CPU will accumulate less thread CPU time than wall time while competing; involuntary context switching should become observable, but exact division depends on scheduler, other load and policy.

**Actual:**
~~~text
contention affinity_cpu=0 workers=2 duration_limit_ms=500
contended-B pid=468 tid=468 wall_ms=450.00 cpu_ms=224.97 voluntary_delta=0 involuntary_delta=54
contended-A pid=467 tid=467 wall_ms=450.00 cpu_ms=230.50 voluntary_delta=0 involuntary_delta=56
~~~

**Interpretation:** both elapsed ~450 ms while receiving ~225–230 ms of CPU, a strong signal for CPU contention in this **pinned-core** experiment. Involuntary context switches increased. **Negative case:** such a result without verified affinity/other workload might reflect quota or other interruptions; equality of CPU share is not guaranteed. **Verification:** \`sched_getaffinity\` selected one permitted CPU and \`sched_setaffinity\` pinned each child to it; no system-wide affinity changes. **Not directly measured:** per-worker runnable queue wait nanoseconds. The difference \`wall − CPU\` is not automatically equal to run-queue wait.

## Experiment E: different native thread states in the same process

**Prediction:** a process with CPU, timer and pipe-wait threads can contain both runnable and sleeping tasks simultaneously. Process-level aggregation masks the distinction.

**Actual snapshot and outcomes:**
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
thread-observe pid=469 leader_tid=469 workers=3
thread-pipe pid=469 tid=473 wall_ms=310.12 cpu_ms=0.02 voluntary_delta=1 involuntary_delta=0
thread-cpu pid=469 tid=471 wall_ms=420.00 cpu_ms=419.34 voluntary_delta=0 involuntary_delta=10
thread-sleep pid=469 tid=472 wall_ms=520.11 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

**Interpretation:** one TGID/PID contained a busy native TID and two waiting TIDs. The \`l\` suffix in \`ps STAT\` is an attribute indicating a multithreaded process, **not another execution state**. **Negative case:** snapshots taken before or after the work interval would differ. **Verification:** two independent representations (\`ps -T\` and each \`/proc/<pid>/task/<tid>/status\`) agreed in the bounded sampling window; measured per-thread CPU clocks supported the causal labels. No PetClinic thread pool was observed.

## Experiment F: similar response-duration analogues, opposite CPU attribution

**Prediction:** two controlled operations taking ~220 ms may have nearly identical wall time but radically different CPU demand.

**Actual:**
~~~text
response-cpu pid=497 tid=497 wall_ms=220.00 cpu_ms=219.59 voluntary_delta=0 involuntary_delta=3
response-wait pid=499 tid=499 wall_ms=220.12 cpu_ms=0.03 voluntary_delta=1 involuntary_delta=0
~~~

**Interpretation:** an elapsed-time histogram by itself cannot attribute cause. These are **single-process analogues**, not an actual HTTP server, Spring WebFlux, socket trace, queueing network or production SLO. The CPU-driven operation did work; the waiting-driven operation slept for a timer. A real gateway diagnosis needs request spans, thread or event-loop evidence and dependency timing.

## Additional read-only procfs probe (not a scheduler trace)

During another bounded timer-sleep execution, the researcher observed:

~~~text
State: S (sleeping)
Threads: 1
voluntary_ctxt_switches: 3
nonvoluntary_ctxt_switches: 0
/proc/<pid>/schedstat: 1307690 0 3
/proc/<pid>/wchan: hrtimer_nanosleep
ps from procps-ng 4.0.4
~~~

These fields are sample-time, task-relative values. Under schedstat semantics, fields represent execution nanoseconds, runnable queue wait nanoseconds and number of scheduling slices where enabled; permissions and kernel config can restrict values. A **zero** in field two does not prove *every conceivable* scheduling delay is absent. A wait channel is a kernel symbol/location, not a complete explanation of the user's HTTP latency. Reading these files does not create a kernel trace.

A read of \`/proc/loadavg\` yielded \`0.04 0.02 0.00 1/169 500\` during the original run. That describes kernel/system aggregate context at that instant, not per-process CPU utilization or user-request delay. The \`/proc/pressure/cpu\` read did not return a usable captured line in this environment; **no CPU PSI value is asserted**.

## Concurrency and sampling caveats

- \`R\` includes running *and runnable* tasks. A brief \`ps\` snapshot cannot show an entire schedule history.
- \`%CPU\` is derived from time-related accounting and tool-specific intervals; it is neither a latency measurement nor a direct queue occupancy measurement.
- \`S\` can indicate an intentional event wait or a stalled request context. Neither follows from the letter alone.
- \`D\` was **not intentionally induced**. It is a special uninterruptible-wait state, often related to kernel waits; it is not always permanent nor is it safe to assume immediate termination by signal.
- \`T\`, \`t\`, \`Z\` are explained conceptually only, with later lifecycle parts responsible for deeper practice.
- Wall and CPU clocks are independent; scheduling and timer precision can produce variation. All values are environment-specific.
- Controlled C pthread results are **not** proof of a Java executor configuration or PetClinic gateway behavior.
- The source does not change global scheduler policy, cgroup quota, \`nice\` level or sysctl configuration; the CPU contention branch only restricts its children to an already-allowed CPU.
- The runner uses an owned temporary directory and cleans up its process and output files. Prior stages 1.1.1/1.1.2 remain independent.

## Replication and acceptance

Run \`bash labs/1.1.3/run-local.sh\` on an owned, disposable Linux VM/container with GCC, Bash, coreutils, procps and Python-free tooling. Inspect actual output, kernel/clock version and exit status; compare signs and qualitative relationships, **not fixed numeric PIDs or durations**. Some restricted runners may disallow setting affinity even within their allowed CPUs; in that case record that branch as **blocked** instead of claiming success. [GitHub Actions run 42884552386](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42884552386) independently recompiled and ran the committed bounded C task-state lab successfully on its Linux runner. The exact PID and time values in the evidence record belong to the earlier isolated Debian execution, not the runner. Build, lint, curriculum checks and desktop Chromium checks also passed.

## References

- [Linux \`/proc/<pid>/stat\` task states](https://man7.org/linux/man-pages/man5/proc_pid_stat.5.html)
- [Linux kernel scheduler statistics](https://www.kernel.org/doc/html/latest/scheduler/sched-stats.html)
- [Linux \`/proc\` filesystem documentation](https://docs.kernel.org/filesystems/proc.html)
- [Part 1.1.3 full manuscript](../../../docs/lessons/cluster-1-1/PART_1_1_3_TASK_STATES_CPU_LATENCY_V1.md)
- [PetClinic pinned source](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9)

The references document Linux interface semantics. All listed numerical measurements were captured from the isolated experiment rather than copied from reference examples.
