# Cluster 1.1 — Linux Execution and Diagnostic Primitives
## Authoritative Deep-Learning Blueprint V1.0 · React Academy V0.2

> **Historical Phase 0 status (at blueprint creation): blueprint specified; 0 lessons authored, implemented, verified or marked complete.** For the **current** authored lesson state, consult [PROGRESS_LEDGER](../progress/PROGRESS_LEDGER.md), [current-state recovery](../governance/CURRENT_STATE.md) and the live typed lesson registry. Do not treat this dated sentence as the present lesson count. This document is the chapter/part *scope contract*, not the lessons themselves and not an executed experiment report.

- **Roadmap:** [Master Roadmap V1](../roadmap/MASTER_ROADMAP_V1.md), Phase 1, Cluster 1.1 (existing cluster ID preserved).
- **Execution policy:** [Dual-Repository Execution Contract V1](../contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md).
- **Application:** [PetClinic fork](https://github.com/fasiltadesse22/spring-petclinic-microservices), baseline commit `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`.
- **Audit:** [PetClinic Baseline Audit V1](../audits/PETCLINIC_BASELINE_AUDIT_V1.md).
- **Project evolution:** [Project Evolution Map V1](../roadmap/PROJECT_EVOLUTION_MAP_V1.md).
- **Intended outcomes:** internal mechanisms, safe failure engineering, evidence interpretation, operational design and Staff-level explanation.
- **Execution platform:** supported Linux host or isolated Linux VM with systemd and cgroups v2 for applicable exercises. macOS desktop is fine to read the academy but not a substitute for Linux kernel evidence; indicate when a container guest or restricted host does not expose the required interface.

## 1. Engineering problem, scope and success definition

An HTTP gateway appears slow, stops responding, restarts unexpectedly, or cannot start. A framework stack trace may be insufficient: the engineer must trace the **Linux execution contract** beneath the JVM. Who created the process? What changed when a thread blocked? Why did the process exit? Did PID 1 supervise or reap it? Was the process out of memory globally or constrained by a cgroup? Did its FD table reach a soft limit? Can the journal, /proc and a syscall trace distinguish those possibilities?

**In scope:** user/kernel boundary and task model; PIDs/TIDs/ancestry; R/S/D/Z states and scheduling signals; process start/exec/exit/wait; POSIX signals and their consequences; PID 1, zombies, orphans and child reaping; systemd service units and journal evidence; health/readiness vs PID existence; file descriptors/open-file descriptions and sockets as FDs; inherited soft/hard limits and EMFILE/ENFILE; virtual/resident memory and reclaim; kernel/cgroup OOM vs JVM OOME; cgroups v2 observability and CPU pressure; Linux UID/GID/modes/capabilities; namespaces overview; /proc, ps, ss, lsof, strace, perf, journald; repeatable PetClinic host process evidence; root cause and operational decisions.

**Deliberately not taught in full here:** Java object/JVM internals, Spring internals and HTTP client implementation (Course 1); distributed retries/idempotency/domain correctness (Course 2); TCP/UDP/DNS/packet path (Clusters 1.2–1.4); OCI runtime and namespace implementation (Cluster 2.2); Compose networking (2.3); Kubernetes scheduling (3.3); platform-wide OTel (7.1); production SRE error budgets (7.2). Introduce only the minimal bridge concepts where needed.

**Entry criteria:** basic command line, shell variable/path, files and permissions vocabulary, what a request/response is. A self-contained optional preflight covers Linux VM access, read-only commands, avoiding privileged shells, and process ownership. No previous Course 1/2 completion assumed.

**Exit criteria:** independently reproduce a differential diagnosis for at least four Linux host failures; show before/after evidence and safe rollback; distinguish user-space symptom from kernel mechanism; explain PID1 and resource-policy alternatives; correlate raw evidence; author a runbook and defend the decision under adversarial review. This exit criterion applies **after** later lesson implementation; it is not attained by reading the blueprint.

## 2. Dependency-driven chapter design

The 7 chapters below contain 24 individually scoped parts. Dependencies are not merely a calendar order: understanding process identity is needed before interpreting signals or FDs; understanding memory accounting is needed before OOM/cgroups; understanding supervision and /proc is needed before a real PetClinic incident review.

| Chapter | Core focus | Parts | Learning outcome |
|---|---|---|---|
| C01 | Linux execution model, process identity and scheduling | 1.1.1, 1.1.2, 1.1.3 | Explain user/kernel boundaries, executable loading, process/thread identity, scheduling states and waiting without conflating CPU usage with response latency. |
| C02 | Lifecycle control, PID 1 and service supervision | 1.1.4, 1.1.5, 1.1.6, 1.1.7 | Distinguish process death, loss of readiness, zombie/orphan states, signal behavior and supervision strategies; connect startup races to evidence. |
| C03 | File descriptors, kernel objects and resource ceilings | 1.1.8, 1.1.9, 1.1.10 | Correlate FD table, open-file descriptions, socket endpoints, inheritance and process/system limits; diagnose resource leaks. |
| C04 | Memory pressure, cgroups and CPU contention | 1.1.11, 1.1.12, 1.1.13, 1.1.14 | Explain memory mappings, RSS/VSZ, page faults and pressure; distinguish kernel OOM, cgroup OOM, JVM OOME, throttling and blocked work. |
| C05 | Identity, least privilege and isolation boundaries | 1.1.15, 1.1.16, 1.1.17 | Reason about UID/GID and directory/file permissions, capabilities and syscall restrictions, and why process isolation is not identical to security. |
| C06 | Observability and forensic workflow | 1.1.18, 1.1.19, 1.1.20, 1.1.21 | Combine procfs, process and socket tools, journald, syscall tracing and perf without confusing snapshots, samples, counters and traces. |
| C07 | PetClinic baseline, controlled failures and Staff-level synthesis | 1.1.22, 1.1.23, 1.1.24 | Prepare a repeatable gateway operating profile, incident game days, runbook, evidence bundle and handoff to container internals without modifying PetClinic during blueprint creation. |

**Causal progression:**
```text
C01 User/kernel + process identity + states
 ├──→ C02 Lifecycle + PID1 + signals + systemd + readiness
 ├──→ C03 FD ownership + limits + sockets
 └──→ C04 Memory + cgroups + CPU pressure
             │
C03 + C04 ───┴──→ C05 identity + permissions + namespace boundaries
C01–C05 ────────→ C06 forensic tools + evidence triangulation
C02+C03+C04+C06 → C07 PetClinic host runbook + safe game day + Staff defense
```

### Important internal dependencies (part IDs)

- **1.1.1** ← entry foundation
- **1.1.2** ← 1.1.1
- **1.1.3** ← 1.1.2
- **1.1.4** ← 1.1.2
- **1.1.5** ← 1.1.4
- **1.1.6** ← 1.1.4, 1.1.5
- **1.1.7** ← 1.1.6
- **1.1.8** ← 1.1.2
- **1.1.9** ← 1.1.8
- **1.1.10** ← 1.1.8, 1.1.9
- **1.1.11** ← 1.1.3
- **1.1.12** ← 1.1.11
- **1.1.13** ← 1.1.11, 1.1.12
- **1.1.14** ← 1.1.3, 1.1.13
- **1.1.15** ← 1.1.8
- **1.1.16** ← 1.1.15
- **1.1.17** ← 1.1.2, 1.1.16
- **1.1.18** ← 1.1.2, 1.1.11, 1.1.13
- **1.1.19** ← 1.1.1, 1.1.18
- **1.1.20** ← 1.1.6, 1.1.18
- **1.1.21** ← 1.1.3, 1.1.14, 1.1.19
- **1.1.22** ← 1.1.7, 1.1.10, 1.1.18
- **1.1.23** ← 1.1.9, 1.1.12, 1.1.20, 1.1.21
- **1.1.24** ← 1.1.22, 1.1.23

## 3. Chapter-by-chapter learning obligations

### Chapter 1.1.C01 — Linux execution model, process identity and scheduling

**Engineering question:** How does a Linux host turn code into running, sleeping and terminating processes, and what can an observer prove?

**Mechanism outcome:** Explain user/kernel boundaries, executable loading, process/thread identity, scheduling states and waiting without conflating CPU usage with response latency.

**Prerequisites:** Basic command-line navigation, files, environment variables, and client/server vocabulary; introduce missing fundamentals within chapter.

**Required visual model:** User ↔ syscall boundary ↔ kernel; task/parent/thread tree; runnable/sleeping state transitions.

**Chapter checkpoint (future execution):** Draw the gateway's inferred process/thread tree, distinguish identity from state, explain an idle process with high request latency.

**Part-by-part scope:**

#### Part 1.1.1 — From shell command to executing Linux workload

- **Prerequisite contract:** cluster entry preflight; no prior part.
- **Technical mechanisms to explain from first principles:** ELF loading, execve, address space, system calls, privilege boundary, libc/JVM as user-space program, kernel ownership of tasks and I/O; the difference between command, program, process and service.
- **Planned hands-on investigation (not run):** Compare inferred stages of launching a gateway JAR with a tiny deterministic shell process; annotate when kernel transitions happen; use read-only /proc and command-line evidence.
- **Negative case / misconception to disprove:** Confuse a Java method call with a kernel syscall, or claim a process is a container or that systemd is the kernel.
- **Evidence and instrumentation acceptance:** Command, exact kernel version, UID, executable path, ps and /proc/<pid>/exe/comm/status observations with caveats on permissions.
- **Boundary and architectural trade-off:** Explain what can and cannot be inferred about JVM startup without Java-specific profiling; separate Spring framework from OS.
- **Independent mastery and adversarial question:** Derive the complete user-space→syscall→kernel causal path and identify one measurement that would falsify a proposed startup explanation.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.2 — Process identity, ancestry, fork/exec and thread ownership

- **Prerequisite contract:** 1.1.1
- **Technical mechanisms to explain from first principles:** PID/PPID, task identity, process group/session, fork/clone/exec inheritance, per-thread TID, /proc/<pid>/task, reparenting, PID reuse and race conditions in sampling.
- **Planned hands-on investigation (not run):** Construct a parent/child process tree using a disposable launcher; inspect ps -ef, pstree, /proc pid task; correlate main gateway PID with threads without assuming thread-per-request.
- **Negative case / misconception to disprove:** Mistake PID reuse for survival, assume a thread is a separate service, or infer a parent from a stale snapshot.
- **Evidence and instrumentation acceptance:** Timestamped ps/pstree snapshots, PPID/PGID/SID and /proc task listing; note process exit between sampling points.
- **Boundary and architectural trade-off:** Compare /proc kernel task view to JVM thread identifiers only as a boundary mapping, not JVM internals.
- **Independent mastery and adversarial question:** Rebuild a task ancestry story from evidence and explain failure modes of naive PID-based automation.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.3 — Runnable, sleeping and blocked: CPU time versus latency

- **Prerequisite contract:** 1.1.2
- **Technical mechanisms to explain from first principles:** Linux task states R/S/D/T/Z, runnable queues, involuntary/voluntary context switching, wait channels, CPU scheduler concepts and why a blocked thread can still hold a request.
- **Planned hands-on investigation (not run):** Run CPU-bound and I/O-waiting disposable processes, compare ps STAT, %CPU, load average and /proc sched indicators under controlled conditions.
- **Negative case / misconception to disprove:** Claim high latency necessarily implies high CPU; assume D state is killable immediately; equate load average with CPU percentage.
- **Evidence and instrumentation acceptance:** Time-correlated state/CPU/threads counts, measurement interval, context-switch changes and observed queue symptoms.
- **Boundary and architectural trade-off:** Keep deep scheduler policies and JVM executor design for their dedicated areas; focus on observable kernel state.
- **Independent mastery and adversarial question:** Distinguish CPU contention from waiting with at least two independent signals and uncertainty limits.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


### Chapter 1.1.C02 — Lifecycle control, PID 1 and service supervision

**Engineering question:** Who owns process startup, shutdown, exit status, child reaping and restart policy?

**Mechanism outcome:** Distinguish process death, loss of readiness, zombie/orphan states, signal behavior and supervision strategies; connect startup races to evidence.

**Prerequisites:** C01 task identity, parent/child links and kernel/user transitions.

**Required visual model:** Process lifecycle graph including exit/wait/reaping; supervisor restart decision; application startup dependency timeline.

**Chapter checkpoint (future execution):** Analyze a stopped or crash-looping gateway, choose a safe supervisor behavior and show what evidence differentiates failure modes.

**Part-by-part scope:**

#### Part 1.1.4 — Signals, termination and observable exit outcomes

- **Prerequisite contract:** 1.1.2
- **Technical mechanisms to explain from first principles:** Signals SIGTERM/SIGINT/SIGHUP/SIGKILL/SIGSTOP, default actions, masks/handlers, delivery to threads/processes, exit status convention and shells' 128+signal representation.
- **Planned hands-on investigation (not run):** Send controlled TERM then KILL only to disposable owned processes; record timeout, handler cleanup, exit status and journal/log path; draft future gateway shutdown test.
- **Negative case / misconception to disprove:** Believe SIGKILL runs shutdown hooks, assume kill command necessarily terminates immediately, or treat every nonzero exit as an OOM.
- **Evidence and instrumentation acceptance:** Signal sent, target PID/start time, wait exit status, timestamps, stderr and any child status; no sensitive data.
- **Boundary and architectural trade-off:** Contrast graceful vs immediate termination and note that HTTP draining is application-level behavior.
- **Independent mastery and adversarial question:** Identify signal vs application failure vs kernel kill from evidence and explain why abrupt kill sacrifices cleanup.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.5 — PID 1, zombies, orphans and child reaping

- **Prerequisite contract:** 1.1.4
- **Technical mechanisms to explain from first principles:** wait/waitpid, exit status retention and zombie task, orphan reparenting, init/subreapers, PID 1 responsibilities and altered signal handling for namespace PID 1.
- **Planned hands-on investigation (not run):** Use a harmless short-lived child/parent lab to observe PPID/STAT and wait; compare host PID 1 and namespace PID 1 conceptually.
- **Negative case / misconception to disprove:** Assume an orphan is always a zombie, SIGKILL can reap zombies, or a process becomes unkillable solely because PPID changes.
- **Evidence and instrumentation acceptance:** ps task tree and state before/after parent wait; environment note on init and namespace assumptions.
- **Boundary and architectural trade-off:** Container PID 1/entrypoint semantics get fuller treatment in Cluster 2.2; teach just enough boundary here.
- **Independent mastery and adversarial question:** Account for a stuck shutdown or growing zombie count without conflating process count with thread count.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.6 — systemd supervision, units and restart semantics

- **Prerequisite contract:** 1.1.4, 1.1.5
- **Technical mechanisms to explain from first principles:** systemd service types, ExecStart, dependencies and ordering, Wants/Requires vs After, Restart, RestartSec, StartLimit*, environment, working directories, cgroups, journal units.
- **Planned hands-on investigation (not run):** In a Linux VM with systemd, create a disposable non-privileged service to compare direct shell launch, status, restart and journal outputs; PetClinic gateway remains a planned target.
- **Negative case / misconception to disprove:** Assume After guarantees dependency readiness, Restart always repairs application faults, or systemd is available on every Linux/container host.
- **Evidence and instrumentation acceptance:** systemctl cat/show/status, systemctl list-dependencies, journalctl -u, failure counter, unit file digest and timestamped restarts.
- **Boundary and architectural trade-off:** Compare systemd-based host supervision to Compose/Kubernetes in later clusters; avoid adopting systemd as application architecture.
- **Independent mastery and adversarial question:** Defend service type and restart/backoff for a fault scenario, including safeguards against thrash.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.7 — Startup readiness, crash loops and graceful shutdown contracts

- **Prerequisite contract:** 1.1.6
- **Technical mechanisms to explain from first principles:** Boot vs ready distinction, dependency availability, timeouts, retry loops and restart escalation, JVM process exit vs HTTP readiness, shutdown signals, in-flight requests and health checks.
- **Planned hands-on investigation (not run):** Build a startup timeline for Config Server → Eureka → API Gateway from source-inspected configs; plan to compare app health, PID presence and gateway response under restart.
- **Negative case / misconception to disprove:** Treat process running as service ready, Compose depends_on as application dependency correctness, or a restarted PID as proof of recovery.
- **Evidence and instrumentation acceptance:** Readiness probes, HTTP timestamps, process and unit lifecycle evidence (future runtime); record failures and external config revision.
- **Boundary and architectural trade-off:** Domain retry/idempotency belongs to Course 2; here diagnose process supervision and health boundaries.
- **Independent mastery and adversarial question:** Write an operational startup/shutdown specification with a falsifiable readiness criterion.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


### Chapter 1.1.C03 — File descriptors, kernel objects and resource ceilings

**Engineering question:** What does a process actually own when it opens files, pipes and sockets, and what happens at capacity?

**Mechanism outcome:** Correlate FD table, open-file descriptions, socket endpoints, inheritance and process/system limits; diagnose resource leaks.

**Prerequisites:** C01 process identity and C02 inheritance/exit/reaping.

**Required visual model:** Process FD table → open-file description → inode/socket/pipe; soft/hard limit threshold.

**Chapter checkpoint (future execution):** Distinguish EMFILE from ENFILE, demonstrate that socket count and FD count differ, and propose a safe exhaustion experiment.

**Part-by-part scope:**

#### Part 1.1.8 — File descriptor tables, shared open files, pipes and sockets

- **Prerequisite contract:** 1.1.2
- **Technical mechanisms to explain from first principles:** FD numbering, per-process descriptor table vs shared open-file description, reference counts, inode/socket/pipe object, close-on-exec, inheritance, dup/dup2, select/poll abstraction preview.
- **Planned hands-on investigation (not run):** Inspect /proc/<pid>/fd and fdinfo for disposable readers, pipes and listener; visualize mapping of two FDs to one open-file description.
- **Negative case / misconception to disprove:** Assume FD numbers are globally unique, closed descriptor always closes underlying object, or each socket equals one request.
- **Evidence and instrumentation acceptance:** /proc fd/fdinfo listing, inode targets, lsof filtered by PID; source/target process relationship and permissions.
- **Boundary and architectural trade-off:** Deep socket states and TCP belong to Cluster 1.3; this part stays in process resource ownership.
- **Independent mastery and adversarial question:** Predict what survives fork/exec and how FD leakage can occur across subprocess boundaries.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.9 — Limits, ulimit inheritance and FD exhaustion

- **Prerequisite contract:** 1.1.8
- **Technical mechanisms to explain from first principles:** RLIMIT_NOFILE soft/hard, /proc/<pid>/limits, shell ulimit, systemd LimitNOFILE, global fs.file-max and file-nr, EMFILE vs ENFILE, leak and burst dynamics.
- **Planned hands-on investigation (not run):** In an isolated lab, lower soft limit and exhaust only test process FDs; observe failure with limit counter, restore environment and show effect of reopening resources.
- **Negative case / misconception to disprove:** Raise limits blindly without locating leak, assume root always escapes limits, or conflate file-system disk full with EMFILE.
- **Evidence and instrumentation acceptance:** Limit before/after, FD counts over time, syscall error/errno, cleanup proof, resource consumption.
- **Boundary and architectural trade-off:** Application connection pooling is Course 1; infrastructure diagnosis of inherited constraints is Course 3.
- **Independent mastery and adversarial question:** Distinguish process limit from system-wide ceiling and defend mitigation versus permanent fix.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.10 — Socket and FD ownership across the PetClinic request path

- **Prerequisite contract:** 1.1.8, 1.1.9
- **Technical mechanisms to explain from first principles:** Listening sockets vs accepted connections, socket inode/FD ownership, connection state snapshot, port binding, shared listener possible, network namespace identification preview.
- **Planned hands-on investigation (not run):** Plan inspection of gateway listener (8080), customers (8081), and Config/Eureka ports; relate ss -lntp to lsof -p and /proc fd on a Linux host.
- **Negative case / misconception to disprove:** Treat a published host port as identical to the process's listening socket, mistake TIME_WAIT for an FD leak, or count sessions as files one-to-one.
- **Evidence and instrumentation acceptance:** ss -lntp, lsof and /proc evidence with host/network-namespace labels; compare same PID consistently.
- **Boundary and architectural trade-off:** Packet flow, SYN state and DNS belong to Cluster 1.3, Docker port mapping to Cluster 2.3.
- **Independent mastery and adversarial question:** Explain why socket count and FD count may diverge and how to test port ownership safely.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


### Chapter 1.1.C04 — Memory pressure, cgroups and CPU contention

**Engineering question:** How do allocation, reclaim, OOM policy, quotas and contention affect the Linux host and a JVM service?

**Mechanism outcome:** Explain memory mappings, RSS/VSZ, page faults and pressure; distinguish kernel OOM, cgroup OOM, JVM OOME, throttling and blocked work.

**Prerequisites:** C01 scheduler/task states and C03 resource accounting.

**Required visual model:** Virtual memory → page mappings → resident pages; host vs cgroup budget; CPU scheduler queue.

**Chapter checkpoint (future execution):** Produce a causal hypothesis and measurement plan for a slow or abruptly terminated PetClinic gateway without assuming a memory leak.

**Part-by-part scope:**

#### Part 1.1.11 — Virtual memory, resident memory and page faults

- **Prerequisite contract:** 1.1.3
- **Technical mechanisms to explain from first principles:** Virtual address space, mmap/brk basics, virtual size versus RSS/PSS, anonymous/file-backed pages, page cache, minor/major faults, shared memory accounting and /proc status/smaps_rollup.
- **Planned hands-on investigation (not run):** Compare resident and virtual measurements for a controlled memory allocator and a resting gateway JVM if available; annotate non-heap and page cache without internal JVM detour.
- **Negative case / misconception to disprove:** Assume VSZ is RAM used, treat cache as unreclaimable leak, or add per-process RSS to equal unique physical RAM.
- **Evidence and instrumentation acceptance:** /proc/<pid>/status, smaps_rollup, ps RSS/VSZ, system memory summary with sampled intervals.
- **Boundary and architectural trade-off:** Course 1 owns JVM heap/GC deep dive; relate OS counters to JVM only where necessary.
- **Independent mastery and adversarial question:** Explain apparent memory growth under stable heap with multiple plausible hypotheses and discriminating counters.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.12 — Memory reclaim, pressure and OOM classification

- **Prerequisite contract:** 1.1.11
- **Technical mechanisms to explain from first principles:** Reclaim, swap, page faults, PSI memory pressure, oom_score/oom_score_adj, global kernel OOM, cgroup OOM, JVM OutOfMemoryError and distinct termination evidence.
- **Planned hands-on investigation (not run):** In isolated bounded cgroup/VM, create controlled pressure and observe kernel logs and memory.events; compare with a JVM-thrown OOME case without exhausting host.
- **Negative case / misconception to disprove:** Assume every exit 137 proves OOM, or all OOM events originate in JVM heap; infer a leak from one snapshot.
- **Evidence and instrumentation acceptance:** Kernel/journal OOM event, cgroup memory.events, service exit, max memory, pressure counters, command timestamps.
- **Boundary and architectural trade-off:** Resource policy and throttling depth in 1.1.13; JVM tuning belongs to Course 1.
- **Independent mastery and adversarial question:** Categorize OOM cause, reclaim state, kill victim and mitigation using independent kernel and application evidence.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.13 — cgroups v2 accounting, hierarchy and resource enforcement

- **Prerequisite contract:** 1.1.11, 1.1.12
- **Technical mechanisms to explain from first principles:** Unified hierarchy, cgroup membership from /proc/<pid>/cgroup, memory.current/max/high/events, cpu.stat, cpu.max, pids.current/max, io.stat and delegated control.
- **Planned hands-on investigation (not run):** Read an owned process's cgroup hierarchy, then in sandbox restrict memory/CPU/pids and measure counters; compare host memory availability to effective cgroup limit.
- **Negative case / misconception to disprove:** Assume cgroup scope and host scope are interchangeable, or memory.max exactly equals JVM -Xmx.
- **Evidence and instrumentation acceptance:** cgroup path, controller files, before/after counters, kernel version, cgroup v1/v2 check.
- **Boundary and architectural trade-off:** Container runtime namespace/cgroup creation is Cluster 2.2; here learn observer and enforcement semantics.
- **Independent mastery and adversarial question:** Explain a process killed while host reports free memory, using hierarchical limit evidence.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.14 — CPU saturation, pressure, load averages and perf hypotheses

- **Prerequisite contract:** 1.1.3, 1.1.13
- **Technical mechanisms to explain from first principles:** Runnable tasks, CPU usage versus capacity, load average interpretation, context switches, CPU pressure and throttling, on-CPU sampling versus off-CPU waiting.
- **Planned hands-on investigation (not run):** Compare CPU-bound and sleep-bound test programs using ps/top, vmstat, /proc/pressure/cpu, cgroup cpu.stat; plan safe perf sample.
- **Negative case / misconception to disprove:** Assume low utilization proves no performance issue, or high load means CPU alone is bottleneck; use perf without permission/context safeguards.
- **Evidence and instrumentation acceptance:** Time-aligned CPU/time/pressure/throttle metrics and evidence of runnable backlog with stated measurement resolution.
- **Boundary and architectural trade-off:** Detailed kernel perf analysis and JVM profiler use are cross-reference, not mandatory detours.
- **Independent mastery and adversarial question:** Propose at least two explanations for latency and a sequence of minimally invasive tests.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


### Chapter 1.1.C05 — Identity, least privilege and isolation boundaries

**Engineering question:** Which kernel access controls and namespace boundaries determine what a process can see or do?

**Mechanism outcome:** Reason about UID/GID and directory/file permissions, capabilities and syscall restrictions, and why process isolation is not identical to security.

**Prerequisites:** C01 process credentials, C03 file objects and C04 resource accounting.

**Required visual model:** Credential → DAC/ACL → capability/LSM decisions; host vs PID/mount/UTS/net/user namespace matrix.

**Chapter checkpoint (future execution):** Explain a permission-denied failure with ownership and execution-bit evidence; identify the containment limits of a container boundary.

**Part-by-part scope:**

#### Part 1.1.15 — UID, GID, file modes, ownership, umask and traversal

- **Prerequisite contract:** 1.1.8
- **Technical mechanisms to explain from first principles:** Effective/real UID and GID, supplementary groups, discretionary access control, owner/group/other permissions, directory execute traversal, umask, setuid distinctions and mounts.
- **Planned hands-on investigation (not run):** Create disposable owned files/dirs and restricted service user; show read versus traverse denial; compare service unit User= with shell identity.
- **Negative case / misconception to disprove:** Assume root inside a namespace is host root, file read bit grants directory traversal, or chmod always overrides ACL/mount policy.
- **Evidence and instrumentation acceptance:** id, stat, namei -l, getfacl if installed, error/errno, directory metadata and mount options.
- **Boundary and architectural trade-off:** Docker USER and Kubernetes securityContext are later applications; avoid premature container hardening lab.
- **Independent mastery and adversarial question:** Explain a failed gateway config file read with identity, ownership and path traversal evidence.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.16 — Capabilities, privilege boundaries and syscall filtering preview

- **Prerequisite contract:** 1.1.15
- **Technical mechanisms to explain from first principles:** Traditional root checks vs per-thread capabilities, permitted/effective/bounding/ambient sets, no_new_privs, seccomp overview, LSM placement and privilege escalation risks.
- **Planned hands-on investigation (not run):** Inspect CapEff/CapBnd from /proc/<pid>/status and controlled permission failure; map privileged bind or ptrace restrictions to correct authority.
- **Negative case / misconception to disprove:** Conflate effective UID 0 with unrestricted kernel privilege, assume seccomp implements filesystem ACLs, or test destructive ptrace on shared system.
- **Evidence and instrumentation acceptance:** capsh/getpcaps where available, /proc status, kernel permission denial and remediation rationale.
- **Boundary and architectural trade-off:** Full namespace/LSM/container security policy is in 2.2/2.4/4.4; conceptual boundary here.
- **Independent mastery and adversarial question:** Differentiate DAC denial, missing capability, seccomp refusal and LSM policy as distinct hypotheses.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.17 — Namespaces: identity and isolation, not yet orchestration

- **Prerequisite contract:** 1.1.2, 1.1.16
- **Technical mechanisms to explain from first principles:** Namespace families PID, mount, network, UTS, IPC, user, cgroup and time, /proc/<pid>/ns handles, setns/unshare at concept level, nested PID numbering and mount view differences.
- **Planned hands-on investigation (not run):** Compare symbolic namespace IDs for host process and sandbox child where permitted; diagram which resources each namespace changes and what remains shared.
- **Negative case / misconception to disprove:** Assume all namespaces are security boundaries, namespace creates own kernel, or host PID always visible inside namespace.
- **Evidence and instrumentation acceptance:** readlink /proc/*/ns/* outputs, process identity contextualized by namespace, permission and host context.
- **Boundary and architectural trade-off:** Deeper mechanics of container runtime creation belongs to Cluster 2.2; network namespace packet paths to 1.4/2.3.
- **Independent mastery and adversarial question:** Explain why two observers can report different PIDs for one task without contradiction.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


### Chapter 1.1.C06 — Observability and forensic workflow

**Engineering question:** How do we move from ambiguous symptoms to kernel-level evidence and a falsifiable diagnosis?

**Mechanism outcome:** Combine procfs, process and socket tools, journald, syscall tracing and perf without confusing snapshots, samples, counters and traces.

**Prerequisites:** C01–C05 model of process, lifecycle, resources and security.

**Required visual model:** Symptoms → competing hypotheses → least-invasive probes → corroboration → decision; trace timeline with confidence labels.

**Chapter checkpoint (future execution):** Draft a minimal-intrusion diagnostic plan whose findings would distinguish CPU saturation, blocking, FD pressure and failed startup.

**Part-by-part scope:**

#### Part 1.1.18 — procfs as a structured but transient evidence surface

- **Prerequisite contract:** 1.1.2, 1.1.11, 1.1.13
- **Technical mechanisms to explain from first principles:** /proc hierarchy, /proc/<pid>/status/stat/cmdline/environ/fd/task/limits/cgroup, procfs permissions, races, PID reuse, atomicity limits and snapshots.
- **Planned hands-on investigation (not run):** Create evidence collection plan for gateway process metadata while preserving sensitive environment variables; correlate timestamps and process starttime.
- **Negative case / misconception to disprove:** Treat one /proc read as an atomic full process snapshot, expose secrets from /proc environ, or ignore rapid process exit.
- **Evidence and instrumentation acceptance:** Sanitized /proc keys, ps/process starttime, timestamps, access errors and redaction log.
- **Boundary and architectural trade-off:** Further JVM observability tools belong to Course 1; kernel interfaces are course focus.
- **Independent mastery and adversarial question:** Produce a safe process evidence bundle with provenance and no leaked secrets.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.19 — strace: syscall timelines and permission-safe diagnosis

- **Prerequisite contract:** 1.1.1, 1.1.18
- **Technical mechanisms to explain from first principles:** ptrace attach permissions, strace -f -tt -T -e trace filters, syscall entry/exit, errno, signal and file/network trace categories, observer overhead and lost context.
- **Planned hands-on investigation (not run):** Trace a disposable subprocess reading a file, waiting on I/O and exiting; plan read-only gateway strace only with explicit safe context.
- **Negative case / misconception to disprove:** Confuse strace time with application latency, assume attaching in production is zero-cost, or parse errno as business-level exception.
- **Evidence and instrumentation acceptance:** Trace sample, command, PID, kernel version, overhead estimate, filter rationale and hypothesized syscall cause.
- **Boundary and architectural trade-off:** Network handshake deep analysis later; strace is an evidence tool, not complete packet capture.
- **Independent mastery and adversarial question:** Translate a concrete syscall error to an OS-layer hypothesis with at least one corroborating probe.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.20 — journald and timeline reconstruction across service restarts

- **Prerequisite contract:** 1.1.6, 1.1.18
- **Technical mechanisms to explain from first principles:** systemd-journald metadata, unit/PID/boot IDs, realtime versus monotonic timestamps, journalctl -u --since -o, rate limits, persistent vs volatile storage and missing-log traps.
- **Planned hands-on investigation (not run):** Correlate controlled supervised test service restarts, exit statuses and app log entries; construct incident timeline without assuming log order across hosts.
- **Negative case / misconception to disprove:** Assume no journal entry means no event, or compare wall-clock timestamps from skewed systems as if exact.
- **Evidence and instrumentation acceptance:** journalctl with _BOOT_ID/_PID/unit fields, service status and timeline with uncertainty/error bars.
- **Boundary and architectural trade-off:** Distributed log aggregation in Cluster 7.1; this part is local host diagnostics.
- **Independent mastery and adversarial question:** Produce an incident timeline and explicitly explain observational gaps.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.21 — perf and layered diagnosis: counters, samples and corroboration

- **Prerequisite contract:** 1.1.3, 1.1.14, 1.1.19
- **Technical mechanisms to explain from first principles:** perf stat counters vs perf record sampling, CPU cycles/instructions, sampling bias, symbols and frame pointers, syscalls vs scheduler events, permissions (perf_event_paranoid), observer effect.
- **Planned hands-on investigation (not run):** In an isolated Linux VM, profile CPU-only disposable test, compare with blocking test, triangulate ps/pressure and sampled perf output.
- **Negative case / misconception to disprove:** Claim sampled stack proves wall time, compare percentage across incompatible sampling conditions, or demand privileged perf on shared machines.
- **Evidence and instrumentation acceptance:** Exact perf command, permissions/denials, sample counts, CPU model, duration, CPU vs wall time and alternate hypothesis.
- **Boundary and architectural trade-off:** JVM async-profiler and GC profiling stay in Course 1; Cluster 7.1 covers production telemetry pipeline.
- **Independent mastery and adversarial question:** Select least-invasive diagnostic order with defensible escalation to perf/strace.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


### Chapter 1.1.C07 — PetClinic baseline, controlled failures and Staff-level synthesis

**Engineering question:** Can we independently profile and triage a Spring service on Linux, defend decisions and preserve reproducible evidence?

**Mechanism outcome:** Prepare a repeatable gateway operating profile, incident game days, runbook, evidence bundle and handoff to container internals without modifying PetClinic during blueprint creation.

**Prerequisites:** C01–C06; pinned PetClinic source commit and external configuration provenance.

**Required visual model:** Host → systemd/process → gateway JVM → FDs/sockets → /proc and metrics; hypothesis/measurement/decision ladder.

**Chapter checkpoint (future execution):** Produce a reversible diagnostic experiment plan with evidence manifest, Staff-level oral defense and explicit deferred work.

**Part-by-part scope:**

#### Part 1.1.22 — Reproducible PetClinic gateway host execution baseline

- **Prerequisite contract:** 1.1.7, 1.1.10, 1.1.18
- **Technical mechanisms to explain from first principles:** JDK/Maven/environment inventory, repo commit and config-service external SHA provenance, dependency startup ordering, gateway listener/process map, health signals and diagnostics safeguards.
- **Planned hands-on investigation (not run):** Plan a Linux-host baseline for spring-petclinic-api-gateway with Config Server and Eureka; optional GenAI disabled; capture process tree, FD counts, memory and startup checkpoints.
- **Negative case / misconception to disprove:** Assume README startup success, hide an upstream config error, use secret-bearing logs or infer readiness from open port alone.
- **Evidence and instrumentation acceptance:** Pinned commit, exact boot logs, Java/Maven/systemd versions, sanitizer, gateway HTTP probe, screenshot only after real run.
- **Boundary and architectural trade-off:** No PetClinic changes in V0.2. Code/config edits begin only during subsequent lesson execution with verification.
- **Independent mastery and adversarial question:** Write an executable runbook that another engineer could follow, with stop and cleanup instructions.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.23 — Safe Linux fault game day: restart, FD, memory and blocked work

- **Prerequisite contract:** 1.1.9, 1.1.12, 1.1.20, 1.1.21
- **Technical mechanisms to explain from first principles:** Hypothesis design, fault isolation, blast radius, signal test, FD exhaustion, cgroup OOM, CPU contention, supervisor restart, rollback and repeatability.
- **Planned hands-on investigation (not run):** Specify four disposable sandbox incidents, runbook guardrails, before/after observations, rollback and decision criteria; later apply selected safe scenarios to gateway.
- **Negative case / misconception to disprove:** Kill production PID, exhaust host-wide resources, treat a process restart as recovery or conflate OOM and manual SIGKILL.
- **Evidence and instrumentation acceptance:** Hypothesis/evidence matrix, run ID, executor, OS kernel, cgroup limits, artifacts, cleanup confirmation and failure classification.
- **Boundary and architectural trade-off:** No actual faults injected in blueprint. Later labs require explicit environment and permission safety checks.
- **Independent mastery and adversarial question:** Differentiate at least four superficially similar incidents with minimal, discriminating evidence.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.


#### Part 1.1.24 — Staff-level incident diagnosis, architecture judgment and handoff

- **Prerequisite contract:** 1.1.22, 1.1.23
- **Technical mechanisms to explain from first principles:** Differential diagnosis, confidence levels, uncertainty, runbook design, risk assessment, SLO blast radius, supervision/limit trade-offs and knowledge transfer to containers.
- **Planned hands-on investigation (not run):** Design mock incident review: gateway exits sporadically, increased FD count, OOM-like exit, retry bursts; propose triage, rollback and next-step infrastructure decisions.
- **Negative case / misconception to disprove:** Make a confident assertion from one graph, skip counterfactual testing, or optimize one service at expense of wider risk.
- **Evidence and instrumentation acceptance:** Evidence chain from raw observation to causal statement, architecture decision record, mitigation vs permanent fix and operator handoff.
- **Boundary and architectural trade-off:** Cross-links forward to container lifecycle 2.2, scheduling 3.3, SRE 7.2 without teaching those full clusters here.
- **Independent mastery and adversarial question:** Defend diagnosis before an adversarial panel and explicitly identify evidence that would change the recommendation.
- **Output of the future lesson:** mechanism diagrams, pre-mortem predictions, exact safe experiment protocol, observed results with provenance, diagnosis, competing explanations, implementation decision, rollback and Staff-level communication. No result is asserted in this blueprint.



## 4. Cross-part mechanism atlas (future interactive visual requirements)

### A. Process lifecycle and ownership

```text
Shell / supervisor
  └── fork()/clone() ──> task (PID, PPID, credentials, inherited FDs)
                         ├── execve() replaces executable image, retains PID
                         ├── runnable (R) ←→ sleeping (S/D) by scheduler/I/O
                         ├── signal observed / handler / default disposition
                         └── exit/termination ──> zombie (Z) until parent waits
                                                └── reaped → PID reusable
```

Caveats: exec does not itself create another process; some signals are blocked/ignored/handled; `SIGKILL` cannot be caught or blocked, yet a task may not disappear instantaneously if stuck in uninterruptible kernel sleep; the shell may display 128 + signal number, not a universal OS exit-code contract; zombie retains exit metadata but is not a running workload.

### B. FD → kernel resource ownership

```text
Process A descriptor table     Shared open-file description        Kernel object
       fd=3 ───────────────┐        (offset, status flags) ───────→ inode/pipe/socket
       fd=7 ───────────────┘
Process B fd=5 (after inheritance) ──┘
```

Closing one descriptor may not close the underlying kernel object if references remain. System-wide file handle exhaustion (ENFILE) is distinct from a per-process descriptor exhaustion (EMFILE). Listening and accepted socket lifetimes require careful host/network namespace context.

### C. Resource-failure classification

```text
Symptom: Gateway disappeared / hung / became slow
  ├─ Process exited voluntarily? → exit code, journald, supervisor
  ├─ Signal termination? → journal + wait status + signal origin
  ├─ JVM OOME? → application logs (not necessarily process killed)
  ├─ Kernel / cgroup OOM kill? → memory.events + kernel logs + cgroup path
  ├─ FD failure? → /proc/<pid>/limits + FD count + EMFILE/ENFILE
  └─ Saturation/wait? → CPU quota, PSI, task states and time-correlated samples
```

Do not treat exit 137 as definitive OOM evidence; it commonly represents SIGKILL observed through a shell/container wrapper and requires external corroboration.

### D. Tool → claim → weakness

| Tool | Defensible question | Common evidence trap |
|---|---|---|
| `ps`, `pstree`, `top` | Which tasks and parents/states exist? | snapshot races, PID reuse, CPU sampling windows |
| `/proc/<pid>/status/limits/fd/cgroup` | What does kernel expose for one task now? | permission denial, non-atomic reads, secrets |
| `ss`, `lsof` | Which processes have listeners, sockets or file handles? | network namespace/privilege mismatch, incomplete visibility |
| `systemctl`, `journalctl` | Who supervised/restarted the process and when? | journal gaps, missing boot ID, unit not necessarily healthy |
| `strace` | Which syscalls/signals/errors happened? | ptrace permissions and overhead; not proof of app semantics |
| `perf` | Which CPU samples/counters support contention? | sampling bias, permission limits, CPU not wall time |
| `/proc/pressure`, `memory.events`, `cpu.stat` | Is host/cgroup under pressure or enforced limits? | wrong cgroup scope, cumulative counters, time alignment |
| JVM/Actuator metrics | What does app believe about its state? | neither kernel resource usage nor causation proof alone |

## 5. Experiment execution design (future lessons)

### Lab environment and guardrails

1. Use a disposable **Linux VM** or owned isolated Linux environment; state distribution, kernel, libc, systemd presence, architecture, cgroup version, privileges and clock source. On a macOS host, Linux experiments must run inside a genuine Linux guest or remote Linux machine.
2. For destructive labs, isolate process, PID namespace/cgroup and effective limits; reserve host headroom; never exhaust all host memory or FDs; ensure out-of-band terminal/control.
3. No live PetClinic production system exists for these exercises; do not inject faults into the shared developer workstation or a cloud account. Begin with tiny controlled test processes. Promote to PetClinic only after a green local baseline.
4. Default to read-only probes. `strace`, `perf`, `unshare` and systemd operations may require capabilities/permissions and can affect runtime; explain permission denied accurately.
5. Pin PetClinic and the external Config Server source commit before claiming reproducible runtime startup. Optional GenAI may require external credentials and can incur costs; keep off for foundational experiments.
6. Record commands and proposed cleanup in the future lesson, but **do not claim execution now**. For each experiment: hypothesis, competing explanations, controlled variable, measurement, stop condition, rollback, evidence SHA/path and post-cleanup verification.

### Evidence record template

```yaml
experiment_id: 1.1.N-E##
status: planned | source-inspected | build-verified | runtime-verified | blocked
application_commit: e8b747ab522721076cacb5cf688eb8a54ba8c5c9
config_commit: UNPINNED  # required before runnable baseline
linux_kernel: NOT_RECORDED
os_distribution: NOT_RECORDED
cgroup_mode: NOT_RECORDED
clock_source: NOT_RECORDED
command_and_arguments: NOT_EXECUTED
hypothesis: ...
expected_signal: ...
competing_hypothesis: ...
actual_exit_code: NOT_OBSERVED
evidence_paths: []
cleanup_confirmed: NOT_EXECUTED
conclusion: NOT_ESTABLISHED
```

### Matrix of future fault experiments

| Scenario | Safe scope | Measurement planned | Distinguishing alternative | Exit/rollback condition |
|---|---|---|---|---|
| TERM vs KILL | Disposable user-owned supervised process | SIGTERM receipt, app cleanup, exit/wait | application failure vs signal | process gone, children reaped |
| Crash loop | disposable systemd user unit / Linux VM | Restart, rate limiting, journal | app not ready but still running | unit disabled/reset-failed |
| FD exhaustion | process-specific low RLIMIT_NOFILE | EMFILE, fd counts, limits | global ENFILE or socket pool pressure | process stops, limits restored |
| Memory pressure | small sandbox cgroup | memory.events, PSI, kernel log | JVM OOME vs cgroup OOM vs host OOM | cgroup removed, RAM normal |
| CPU contention | bounded CPU test worker | cpu.stat throttling, runnable tasks | blocked I/O vs CPU | CPU worker killed, load returned |
| Permission failure | temporary test directories/user | uid/mode/capability and EACCES | missing file or wrong path | permissions reverted |
| Gateway baseline | PetClinic app in local Linux lab | PID, FDs, memory, readiness, timing | Config/Eureka missing or stale | gateway stopped, no leaked secret |

## 6. Deep-learning artifact/visual integration contract

The **React V0.2 blueprint reader** must display all 7 chapters and 24 parts with working navigation and no artificial completion; interactive visuals are orientation/scenario tools, not replacements for text. Required components:
- A dependency explorer to select a part and see its prerequisite lineage; chapter/part list with meaningful outcome and scoped part detail.
- A process-state/ownership visual whose interactive controls explain `fork/exec`, runnable/sleeping, signal, zombie and reaping *without simulating an actual kernel*.
- A diagnostic scenario trainer: present a symptom, require choice of a distinguishing probe, provide feedback that explicitly differentiates plausible causes.
- A chapter checkpoint and evidence-design view, with "planned" versus "observed" distinction.
- Full Markdown blueprint source rendered in application; no omissions, and accessible from main academy navigation.
- Desktop focus: readable long-form text, enough spacing and diagrams; do not block CI on mobile tests.

Future **part lessons** must add in-depth causal diagrams and actual code/command outputs, prediction vs observation, evidence IDs, operational runbooks, mastery questions, common misconceptions and mitigation/rollback. They are not in V0.2.

## 7. Staff-level mastery rubric (for future lesson outcomes)

| Dimension | Introductory competence | Practitioner | Senior/Staff-level criterion |
|---|---|---|---|
| Mechanism | Names tasks, signals, limits | Predicts causal behavior | Explains kernel/user interplay and counterfactuals |
| Evidence | Can run ps/lsof | Correlates two measurements | Builds falsifiable multi-source evidence chain under observability gaps |
| Experiment safety | Follows stop commands | Plans rollback | Sets blast-radius, limits, ownership and no-secret controls |
| Diagnosis | Identifies probable symptom | Differentiates common failures | Defends cause vs correlation and uncertainty to incident lead |
| Trade-offs | Lists one fix | Compares two fixes | Quantifies costs of supervision, limits, retries and resource use |
| Communication | Repeats tool output | Explains to teammate | Gives executive impact, engineer-level mechanism and adversarial Q&A |
| Transfer | Follows PetClinic steps | Reuses lab elsewhere | Designs a second-app evidence plan without PetClinic-specific assumptions |

### Adversarial prompts that must be answered before final cluster sign-off

- A service reports exit code 137. What *three different sources* could establish or refute an OOM diagnosis?
- A process exists, health check fails and the node is mostly idle. How can this occur?
- Why can one descriptor close without releasing the underlying socket? What if it is inherited?
- Why is a zombie not consuming CPU, and why might SIGKILL not remove it?
- Why does `After=network.target` not imply that a remote Config Server is available?
- A JVM reports low heap use while `memory.current` approaches a cgroup limit. What would you inspect?
- How do host PID, namespace PID and TID labels affect a forensic report?
- What observable result would make you *reject* your initial root-cause hypothesis?

## 8. Blueprint completion vs learning completion

**Blueprint V1.0 completion:** Each roadmap mechanism mapped; dependency graph coherent; all seven chapters/24 parts have explicit mechanism, failure, experiment, evidence, and independent mastery; app navigation/diagram/interactive exercises and full source verified; no PetClinic change.

**Not completed by this blueprint:** Maven builds, Java gateway runs, Linux kernel experiments, section-level learning manuscripts, runtime-verified evidence, actual operator incident exercises, or cluster mastery. Those start at **Part 1.1.1** under the dual-repository contract.

## 9. Handoff to subsequent execution

**First executable part:** `1.1.1 — From shell command to executing Linux workload`. Read this blueprint and scope only that part; inspect the inherited PetClinic commit before changes. Build a safe Linux lab and any justified project evolution *first*, record evidence, then author the complete interactive learning experience. Its initial environment may not need changes in PetClinic; document that choice explicitly rather than creating artificial code.

**Do not start Part 1.1.2 or amend Cluster 1.2 scope during Part 1.1.1 without dependency justification.**
