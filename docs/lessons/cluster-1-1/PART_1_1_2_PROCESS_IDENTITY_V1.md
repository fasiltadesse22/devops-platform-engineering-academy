# Part 1.1.2 — Process Identity, Ancestry, Fork/Exec and Thread Ownership

> **Lesson V1.0 · Academy V0.6 · Cluster 1.1 / Chapter C01.** Prerequisite: Part 1.1.1. **Evidence classification:** bounded Linux C process/thread/reparenting experiments and a standalone Java process were actually run in an isolated Debian container; the PetClinic application was **source-inspected but not started**. Diagrams and hypothetical incidents are conceptual. The separate laboratory record contains observed outputs, environment, limitations and reproducibility. **Authored ≠ independently mastered.**

## 1. Why a PID is not a sufficient operational identity

A gateway restarted unexpectedly. An operations script sees the same numeric PID in two snapshots and concludes, “The gateway never restarted.” Another engineer sees 15 rows for the Java PID in a thread listing and declares, “We have 15 gateway services.” Both conclusions can be false.

**Engineering question:** Which identities does Linux maintain for a task, thread group, parent, process group and session, which are stable through fork or exec, and what evidence is needed to reconstruct the *same execution instance* across time?

Start with the causal map, not a command list:

~~~text
Interactive shell (task group / process)       process group (PGID)
  PID 810, TID 810, SID 790                       |
            | fork()                              | membership retained
            +-------------------------------------+
            v
  Child execution context (PID 811, PPID 810, TID 811)
            | execve("/usr/bin/java", ...)
            v
  Same child PID 811; NEW executable image; JVM starts
            |
            +-- Linux thread TID 821 (same TGID 811)
            +-- Linux thread TID 822 (same TGID 811)
            +-- Linux thread TID 823 (same TGID 811)
~~~ 

The numbers above are **illustrative**. They are not measured PetClinic PIDs. A task is not a service, process creation is not image replacement, and a session/process group is not automatically a container.

**Exit criterion:** Build a time-ordered identity story from actual observations; demonstrate fork, exec, thread IDs and reparenting safely; explain how naive PID monitoring fails; and give a defensible, minimal production probe with explicit uncertainty.

## 2. Kernel task identity: PID, TID, TGID, PPID

Linux internally models execution using **tasks** (not a single indivisible “process” abstraction). Each schedulable thread has a kernel task representation, commonly described via the kernel's \`task_struct\`. Individual *task IDs* are scoped by a PID namespace. The user-space \`gettid()\` value identifies a Linux thread; \`getpid()\` returns the thread-group ID (**TGID**) in Linux, which is also the PID that ordinary process-oriented tools display.

For a single-threaded process, the leader's **TID = TGID = process PID**. For a multithreaded process, the leader and worker threads share a **TGID** but normally have distinct **TIDs**. A thread is therefore a separately schedulable kernel task **without automatically being a separate service or address space**.

**PPID** describes the current parent-process relationship visible through the relevant namespace and process APIs. It is not a permanent creation certificate: reparenting can change it. Kernel parent pointers and user-space PPID views have additional nuances with Linux threading, exit and namespaces; this part uses the normal externally observable relationship.

| Identity | Observable API / tool | Meaning | Common false inference |
|---|---|---|---|
| PID (process view) | \`getpid()\`, \`ps -p\` | Thread-group identifier from caller's namespace | PID is unique forever |
| TID (task view) | \`gettid()\`, \`/proc/<pid>/task\` | Individual schedulable Linux task | Every TID denotes a service |
| TGID | \`/proc/<tid>/status\` where accessible | Group shared by native threads | Same TGID means same Java Thread ID |
| PPID | \`getppid()\`, \`ps -o ppid\` | Current observed parent association | PPID cannot change |
| PGID | \`getpgrp()\`, \`ps -o pgid\` | Process-group membership for job control/signals | Parent and child always use distinct PGIDs |
| SID | \`getsid(0)\`, \`ps -o sid\` | Session identity | Session == login account or container |
| Start-time | \`/proc/<pid>/stat\` field 22 | Kernel task start time measured in clock ticks since boot | PID alone is enough to compare snapshots |

**Why TGID matters:** a JVM is commonly a single OS process containing many native JVM threads. A \`ps -T\` listing can show dozens of rows with **one PID column and many SPID/LWP (TID) values**. Counting those as separate application instances is a category error.

## 3. Ownership is a graph of resources, not a directory tree

The kernel task structure refers to other kernel-managed structures. Depending on creation flags, tasks may share or have distinct address spaces, file-descriptor tables, filesystem context, signal-handling state and thread-group membership.

~~~text
Linux task A (TID 1200) -----\
                              \---- same thread group TGID 1200
Linux task B (TID 1204) -----/      |
                                  +-- mm_struct: shared memory mappings
                                  +-- files_struct: commonly shared FD table
                                  +-- fs_struct: commonly shared cwd/root
                                  +-- signal/sighand sharing according to thread model

fork() child (PID/TGID 1210) --> separate mm_struct with COW mappings
                               --> new FD table entries may reference the
                                   same underlying open-file descriptions
~~~ 

**Mechanism:** \`CLONE_VM\` asks for a shared memory address space; \`CLONE_FILES\` shares a descriptor table; \`CLONE_FS\` shares filesystem context; \`CLONE_SIGHAND\` shares signal dispositions. Linux threading involves constrained combinations of flags such as \`CLONE_THREAD\`. Do not assume *all* clone-created tasks have identical resource relationships; flags and kernel validation control the result.

**Important:** “Sharing the same resource” differs by resource type. Separate FD tables can point at a **shared open-file description** (e.g., common file offset after fork), even though table entries are distinct. Conversely, forked address spaces usually begin with copy-on-write relationships but are **not one shared writable virtual address space**. Detailed FD ownership and memory accounting are owned by later parts.

The architecture decision is therefore not “process versus thread in a chart.” It is what state must be isolated, shared, restarted and observed. A crashed JVM thread can affect one process; a separate process may have a different fault boundary, but process boundaries by themselves do not guarantee independence from shared external dependencies.

## 4. Parent-child ancestry: what fork creates

In the ordinary POSIX process model, \`fork()\` yields two execution paths. The **parent** receives the new child's PID; the **child** receives zero; an error returns -1 without a child. Both continue from the call site with different return values. A child's parent association normally points at the forking task's process group, and \`getppid()\` provides an externally readable PPID.

~~~c
pid_t child = fork();
if (child < 0) perror("fork");
else if (child == 0) {
    // Runs in the child. getpid() differs from the parent's.
    _exit(0);
} else {
    // Runs in the parent. child contains the new child's PID.
    waitpid(child, NULL, 0);
}
~~~

**What does the child inherit?** Typically current working directory, environment content, file-descriptor references, process group and session membership, and virtual-memory content initially related by copy-on-write. It receives its **own PID** and distinct process instance, while many values start equal. Linux-specific flags, credentials, inheritance exceptions and runtime/library constraints matter; treating inheritance as a byte-for-byte deep copy is inaccurate.

**Misconception:** Seeing PPID 0 or PPID 1 in an unexpected tool does not prove the process was originally launched by PID 1; adoption, PID namespaces and tool visibility can change the picture.

### Observable fork result

In a verified bounded C lab, a parent began with a private integer **42**. The child assigned **99** to its copy. After waiting, the parent still read **42**. This supports forked writable memory independence for that program; it does not by itself trace every page fault or count physical pages.

## 5. Copy-on-write: duplicated address-space semantics, deferred physical copying

Why isn't \`fork()\` required to copy every memory page immediately? A large process might fork only to exec another image. Eagerly duplicating the entire resident image could be very expensive.

Linux generally arranges parent and child to reference the same physical data pages **read-only / copy-on-write** where appropriate, with separate virtual-address-space metadata and page tables. When one process later writes to such a page, a protection fault can lead the kernel to provide a private writable copy (subject to mappings, optimizations and page state). This preserves ordinary process-private memory semantics without eagerly duplicating every page.

~~~text
Before fork:       parent virtual A -> physical page X (value 42)
Just after fork:   parent virtual A --\
                                         physical page X (COW-protected)
                   child virtual A  --/
After child write: parent virtual A --> page X (42)
                   child virtual A  --> page Y (99)
~~~

**Boundary:** this is the mechanism foundation. Do not infer exact RSS, PSS, page-fault counts or OOM pressure from the simple value experiment. Detailed accounting, \`/proc/smaps\` and memory pressure belong to 1.1.11–1.1.13.

**Engineering consequence:** fork-heavy launchers, pre-fork workers and large runtimes have different memory implications from shared-thread models. Also, forking a **multithreaded** process has significant safety restrictions before exec; a child inherits only the calling thread, and calling arbitrary non-async-signal-safe code in the child before exec can deadlock on inherited library-lock state. Do not design unsafe thread-rich fork hooks merely to demonstrate this lesson.

## 6. fork(), clone(), clone3(), pthread_create() and posix_spawn()

These interfaces are related but not interchangeable.

| Interface | User-visible intent | Identity and sharing |
|---|---|---|
| \`fork()\` | New child process with largely private VM semantics | New PID/TGID; inherited context; COW memory |
| \`clone()\` | Linux-specific configurable task creation | Flags choose VM, FD, FS, thread group, namespaces etc.; historical APIs differ |
| \`clone3()\` | Struct-based extensible Linux task creation | Explicit arguments; may request PID-related features where permitted |
| \`pthread_create()\` | Portable POSIX thread creation | Native Linux implementation typically creates a distinct TID within same TGID and shared address space |
| \`posix_spawn()\` | Start program with configured attributes/actions | Library may choose optimized fork/clone/vfork strategy followed by exec; inspect implementation |
| \`execve()\` | Replace the calling process image | Does **not** create a new process identity on normal success |

A thread does not have to call a different Java service or own a different TCP port. Several native threads may share heap and open descriptor structures in the same JVM. The scheduler can dispatch their Linux tasks separately, but thread creation policy, CPU scheduling and full JVM runtime architecture are intentionally deferred.

**Negative case:** Don't write “\`clone()\` always creates a thread.” Linux clone flags can produce process-like as well as thread-like relationships.

## 7. execve() again: identity survives while execution image changes

Part 1.1.1 demonstrated \`execve()\` loading an ELF image. Here we focus on **identity continuity**.

A common shell path is fork/spawn a child then exec Java *inside that child*. The child's PID ordinarily stays constant through a successful exec; the old executable image, stack and writable mappings are replaced. Many process attributes continue, but signal dispositions, credentials, memory mappings and close-on-exec descriptors follow specific rules.

~~~text
shell PID 400 (PPID 350, PGID 400, SID 350)
    |
    +-- fork(): child PID 420, PPID 400
             |
             +-- execve(): "java" now owns PID 420
                           PPID remains 400 unless ancestry changes
                           PGID/SID normally inherited
                           C runtime / JVM user-space code starts
~~~

In the bounded verified lab, one child printed its PID before and after executing the same compiled binary with a different command argument. Both prints reported **PID 1576**. It did not become two simultaneous processes.

**Important qualification:** executive rules for \`execve()\` called from a nonleader thread, credentials and thread-group teardown are complicated. This lesson does not generalize the simple single-threaded demonstration to every multithreaded exec path.

**Operational impact:** a shell wrapper with \`exec java\` may preserve the wrapper PID; a wrapper that waits on a child instead has another identity topology. If a process supervisor assumes a stable PID across restarts, it can follow the wrong task.

## 8. Process groups and sessions: ancestry is not job control

A **process group** collects processes for job control and group-directed signals. A **session** organizes one or more process groups and optionally controls a terminal. \`setpgid()\` and \`setsid()\` change these relationships under defined constraints; terminals and shells establish much of the topology before a Java command runs.

A forked child ordinarily inherits its parent's PGID and SID, though the child receives a new PID. A pipeline may share a PGID while its members have different PPIDs. A process can be reparented without automatically changing its process group/session.

~~~text
Session SID=900
 ├── process group PGID=901: interactive foreground pipeline
 │      ├── command A PID=901
 │      └── command B PID=902
 └── process group PGID=930: background job
        └── worker PID=930
~~~

These IDs are illustrative. Do not confuse session ID with HTTP session, user login, systemd unit, container, or Kubernetes workload identity.

**Diagnosis:** \`ps -o pid,ppid,pgid,sid,stat,comm\` answers more than a PID/PPID tree alone. But it still gives a snapshot, not a historical event log. Detailed signal delivery and PID 1 belong to Parts 1.1.4–1.1.6.

## 9. Threads: one process can contain multiple Linux tasks

In the ordinary Linux pthread model, threads share a TGID, address space and several resource tables but have their own **TID**, register state, stack, scheduling state and execution path. Each thread is independently schedulable. \`/proc/<tgid>/task\` exposes one directory per visible thread ID.

~~~text
JVM process TGID=1200
 ├── leader TID=1200
 ├── reference handler TID=1204
 ├── compiler worker TID=1205
 └── application thread TID=1206
       ^ same JVM address-space and process identity, not 4 JVM replicas
~~~

A JVM may create native threads for application work, garbage collection, compilation and housekeeping. Modern JVMs can also use virtual threads (depending on runtime) which do **not** map one-to-one to Linux TIDs. Reactor/WebFlux, Netty event loops, servlet pools and asynchronous workloads also invalidate the “one thread equals one request” model.

**Do not equate Java \`Thread.getId()\` with Linux TID.** The Java API identifier has a different contract; Java thread dumps may show an \`nid\` representing a native thread ID on HotSpot, which can be related to \`ps -L\` / \`/proc\` after careful decimal/hex conversion, JVM/version checks and time alignment.

### Verified C thread exercise

One test created three pthread workers plus the leader. \`/proc/self/task\` counted **4 tasks**, \`ps -T\` showed one PID column and four native SPID/LWP identities, and an atomic counter reached **3**. This supports shared process identity, distinct native thread IDs and shared writable state for that test.

It does **not** establish how many Spring threads PetClinic uses or imply that every thread owns a different client request.

## 10. Reparenting: the ancestry tree can change after creation

A parent can exit while a child survives. Linux then reparents the child to an appropriate reaper: a living ancestor registered as a **child subreaper** where applicable, or a namespace's init/reaper. Therefore **PPID is an observed current relationship, not immutable provenance**.

~~~text
Before:    watcher A (subreaper)
                 └─ intermediate B
                       └─ child C

B exits:   watcher A
                 └─ adopted child C

C is the same task instance; its PPID has changed.
~~~

We deliberately avoided abandoning an unmanaged long-lived child. Our bounded C lab registered a watcher with \`PR_SET_CHILD_SUBREAPER\`, coordinated a grandchild's first observation over a pipe, let the intermediate parent exit, then observed the grandchild's PPID change to the watcher. The watcher reaped it.

**Actual sample:** child **1601** initially reported PPID **1600** and later PPID **1599**, the designated watcher. This proves reparenting in this controlled environment, not that a production service manager necessarily adopts children the same way.

**Scope boundary:** comprehensive PID 1, reaping, zombie, shutdown and supervisor policy belongs to Chapter C02. Here reparenting illustrates why process ancestry snapshots need chronology.

## 11. PID reuse: why “kill(1234)” can be a dangerous assumption

A Linux numeric PID is unique only among simultaneously visible processes in a PID namespace, not globally across time. After an old task exits and its identity is freed, the kernel may reuse the same number for a different task. A monitoring or automation script that reads PID N, waits, and later signals N could accidentally act on an unrelated process.

This is a **time-of-check/time-of-use race**:

~~~text
T1: ps says PID 3500 = gateway instance A
T2: gateway A exits; PID 3500 becomes reusable
T3: a different program B receives PID 3500
T4: stale script calls kill(3500) → B may be targeted
~~~

This timeline is illustrative; the lab **did not force PID recycling** through process exhaustion, because that is unsafe and unnecessary.

A stronger observation identity uses a tuple such as **PID namespace + numeric PID + /proc/<pid>/stat starttime + host boot identity**, but even validating starttime followed by a separate signal has a race. Use a **pidfd** (Linux process file descriptor) or trusted supervisor/handle mechanism when available to hold a race-resistant reference to a particular task instance; correctly implement namespace/security policies and close the descriptor. A \`pidfd_open()\` + \`pidfd_send_signal()\` workflow is a future optional bounded investigation, not a claimed experiment here.

**Practical rule:** don't use numeric PIDs from yesterday's logs as a stable identity key. Correlate time, boot and namespace scope before diagnosing “same process.”

## 12. What /proc and tools actually expose

Procfs is a dynamically generated kernel view, not a historical database or guaranteed atomic snapshot. The following interfaces answer different questions:

| Interface | Purpose | Caveat |
|---|---|---|
| \`/proc/<pid>/status\` | PID/TGID/PPid/UID/threads and state metadata | May become stale between reads |
| \`/proc/<pid>/task/\` | Visible per-thread TID directory entries | Threads may appear or exit during enumeration |
| \`/proc/<pid>/task/<tid>/status\` | Per-task details | Namespace visibility and permission matter |
| \`/proc/<pid>/stat\` | Machine-parsable fields including start time | Comm field is parenthesized; simplistic whitespace splitting is unsafe |
| \`/proc/<pid>/exe\` | Kernel executable association | Deleted/renamed file, permission, exec race |
| \`ps -ef\` | Process-oriented snapshot with parent IDs | Not an event log; default selection may hide threads |
| \`ps -T -p <pid>\` | Thread view including SPID/LWP | Linux-native IDs, not Java IDs |
| \`pstree -ap <pid>\` | Ancestry presentation | Parent may disappear/reparent between observations |
| \`top -H -p <pid>\` | Sampled per-thread performance | Sampling/CPU attribution belong to Part 1.1.3 |

**Field 22 caution:** \`/proc/<pid>/stat\` includes \`comm\` in parentheses and can contain spaces or special characters. Do not assume \`awk '{print $22}'\` on a raw stat line always reads starttime correctly. Use a parser that handles the parenthesized comm field and record process/host provenance.

### Observation ladder

~~~bash
date -Ins
uname -srmo
ps -o pid,ppid,pgid,sid,stat,lstart,comm -p "$pid"
ps -T -p "$pid" -o pid,spid,ppid,stat,comm
pstree -ap "$pid"
ls "/proc/$pid/task"
grep -E '^(Name|Pid|Tgid|PPid|Threads):' "/proc/$pid/status"
~~~

Only run commands against a process you own or are permitted to observe. Some interfaces expose arguments or environment values that can contain credentials. Never commit unredacted \`/proc/<pid>/environ\`.

## 13. PID namespaces: identity is scoped, not absolute

A PID namespace permits the same task to have different PID numbers when observed from different namespace levels. \`/proc/<pid>/status\` may provide **NSpid** values for the observer's visible hierarchy, but only when relevant and permitted. Container runtime and Kubernetes identity concepts will be developed later; for this part the critical point is simple:

**A PID without its observation context is ambiguous.**

A process that is PID 1 in one namespace need not be PID 1 on the host. \`pstree\` inside a container may show a different visible ancestry from the host. It is not a contradiction; the observers use different namespace views. Do not infer host-level ownership from container-local output.

**Boundary:** detailed namespace creation/isolation, security capability restrictions and container PID 1 behavior belong to Parts 1.1.15–1.1.17 and subsequent container phases. We do not create new namespaces in this lesson.

## 14. Source-grounded PetClinic application mapping

The [PetClinic fork](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9) remains pinned at **e8b747ab522721076cacb5cf688eb8a54ba8c5c9**, source-inspected only. The [parent Maven POM](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/pom.xml) describes Java 17 and the multi-module Spring Boot project; the [API Gateway](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/spring-petclinic-api-gateway) uses Spring Cloud Gateway.

The following is a **hypothetical verified-launch mapping**, not a claim that PetClinic was started:

~~~text
Terminal PID 200 → shell PID 250 → (fork) child PID 270
                                    └─ (exec) native Java launcher PID 270
                                          ├─ JVM task TID 270
                                          ├─ JVM internal TID 279
                                          └─ application TID 281
                                               |
                         Spring/Cloud gateway initialization
                         (runtime not actually observed)
~~~

We would obtain a real gateway PID from its actual launcher/supervisor, verify starttime and namespace, read \`/proc/<pid>/task\`, correlate with \`ps -L\`, then examine JVM thread dumps if supported. **JVM thread ID != native TID by default.** Do not assume a WebFlux gateway assigns one OS thread per request.

**Project-first decision:** no change to PetClinic is justified. The mechanisms are Linux task ownership and POSIX threading, best isolated in a deterministic C/Java companion lab without altering PetClinic business behavior or introducing a fake controller. The original application source, external Config Server baseline and operational risks are preserved. Actual gateway runtime profiling remains assigned to the cluster's later PetClinic baseline part, 1.1.22.

## 15. Lab contract, safety and actual environment

**Environment actually executed:** 2026-11-10, isolated Debian GNU/Linux 13 container, Linux kernel **6.18.57**, x86_64, GCC **14.2.0**, Bash, \`ps\`/procfs, POSIX threads, OpenJDK **21.0.12.1**. UID 0 was observed **inside a disposable container**; this does not establish host/production authority. The Java example runs on JDK 21 while the PetClinic Maven baseline declares Java 17. No PetClinic JAR was built or executed.

**Safety bounds:** every test uses the same small compiled program; at most a handful of children/threads, fixed sleep periods around 1–2 seconds, explicit \`waitpid\`/\`pthread_join\`, temporary directory cleanup and an outer timeout. No PID exhaustion, fork bombs, host-global limit changes, cloud resources, credentials, or long-lived orphan processes.

**Evidence contract for each experiment:** prediction → setup → command → actual output → mechanistic interpretation → alternative/failure case → verification assertion → engineering consequence. Where no observation exists, label the step **proposed**. The complete source and actual transcript are provided in the [Part 1.1.2 evidence record](../../../evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md).

To repeat in an owned Linux environment:

~~~bash
cd labs/1.1.2
bash run-local.sh
# Optional Java follow-up, if JDK is installed:
javac JavaThreadIdentity.java
java JavaThreadIdentity
~~~

The runner is intentionally not a production monitoring script. Before trusting any process snapshot, check the current process identity and whether your observer is in the same PID namespace.

## 16. Lab A — Parent/child identity and private writable data

**Prediction:** fork creates a new child PID and PPID relationship, initially retaining PGID/SID; writing a normal private C integer in the child does not overwrite the parent's value.

**Setup/execute:** the lab calls \`fork()\`, prints \`getpid/getppid/getpgrp/getsid/gettid\` in both branches, sets the child's \`private_value\` from 42 to 99, then the parent waits.

~~~text
fork-parent pid=1569 ppid=1567 pgid=1567 sid=1549 tid=1569
fork-child pid=1570 ppid=1569 pgid=1567 sid=1549 tid=1570
fork-child private_value=99
fork-parent private_value=42 child=1570
~~~

**Observation:** parent PID **1569**, child PID **1570**, child PPID **1569**, same sample PGID/SID, and different final private values. Those numbers are ephemeral.

**Interpretation:** fork created a distinct child execution context while retaining the group/session associations in this test. Parent/child writable state diverged as predicted. We did not capture page-fault counters, so this is not direct measurement of COW page allocation.

**Negative case:** shared memory explicitly mapped with \`MAP_SHARED\` would have different semantics; do not apply the conclusion to every mapping. **Verification:** the script asserts both final values. **Engineering consequence:** a launcher that forks a worker cannot use a normal post-fork local variable as a shared health signal.

## 17. Lab B — Same PID across exec, distinct executable image

**Prediction:** after fork creates a child, a successful exec in the child replaces its program image while preserving the child's numeric PID in the ordinary single-threaded case.

**Execution:** child prints identity, flushes, then \`execl("/proc/self/exe", "identity", "exec-target", NULL)\`. The new image prints identity again.

~~~text
before-exec pid=1576 ppid=1575 pgid=1573 sid=1549 tid=1576
after-exec pid=1576 ppid=1575 pgid=1573 sid=1549 tid=1576
verification: before/after exec PID equal: 1576
~~~

**Observation:** PID 1576 appears before and after \`execve\`. **Interpretation:** the program image changed; no second simultaneous child was created by exec. **Negative case:** if exec failed, old code could return and report errno; that is not observed here. **Verification:** the runner parses and compares the two numbers rather than accepting a visual guess.

**Engineering consequence:** a PID-based launch observer must distinguish executable replacement from process creation. A wrapper that uses \`exec java\` is not necessarily still running as Bash.

## 18. Lab C — Thread-group membership, /proc task list and shared state

**Prediction:** three pthread workers plus the thread-group leader yield four visible Linux TIDs under a single TGID; their shared atomic counter reaches three.

**Setup:** the C program starts three pthreads, uses a barrier so the main thread observes a stable group, and reads \`/proc/self/task\`. The shell samples \`ps -T\` during the fixed sleep.

~~~text
PID    SPID    PPID STAT COMMAND
1587   1587    1550 Sl   identity
1587   1589    1550 Sl   identity
1587   1590    1550 Sl   identity
1587   1591    1550 Sl   identity
/proc/1587/task: 1587 1589 1590 1591
thread-leader pid=1587 ppid=1550 pgid=1549 sid=1549 tid=1587
thread-worker-0 tid=1589 tgid=1587
thread-worker-1 tid=1590 tgid=1587
thread-worker-2 tid=1591 tgid=1587
thread-task-count=4 shared-counter=3
~~~

**Observation:** four task IDs and one shared process PID; counter increments were visible to leader. **Failure case:** thread exit before sampling can produce fewer entries; timestamps and barrier timing affect the snapshot. **Verification:** the C program checks count and counter; CI repeats the bounded lab.

**Engineering consequence:** investigate the exact Linux TID involved in CPU use or blocking, but do not confuse native IDs with Java API thread IDs or conclude request-per-thread behavior.

## 19. Lab D — Reparenting without abandoning a child

**Prediction:** if an intermediate parent exits, an appropriate configured subreaper can adopt its grandchild; the grandchild keeps its PID while PPID changes.

**Setup:** the test's top-level process calls \`prctl(PR_SET_CHILD_SUBREAPER, 1)\`. An intermediate process forks a grandchild. Pipe synchronization ensures the grandchild reports its original parent before the intermediate exits; the grandchild then reports its adopted parent. The watcher uses \`waitpid\` to reap both.

~~~text
subreaper-watcher pid=1599 ppid=1597 pgid=1597 sid=1549 tid=1599
grandchild-before pid=1601 ppid=1600 pgid=1597 sid=1549 tid=1601
intermediate-parent pid=1600 ppid=1599 pgid=1597 sid=1549 tid=1600
grandchild-after pid=1601 ppid=1599 pgid=1597 sid=1549 tid=1601
subreaper-reaped-grandchild=1601
verification: grandchild reparented to designated subreaper
~~~

**Observation:** grandchild PID 1601 survived, PPID changed from 1600 to 1599. **Alternative:** on a system without the configured subreaper, the adoption target could be namespace init or another subreaper. **Verification:** the runner asserts old/new relationship and successful wait; no child was left running.

**Engineering consequence:** PPID changes are *not* unambiguous evidence of a process restart. Timeline and reaper ownership matter.

## 20. Lab E — Java process and native thread identity: real but limited

An isolated Java example was compiled and run with **OpenJDK 21**. It printed its process PID and Java Thread IDs; independently \`ps -L\` and \`jcmd Thread.print\` were sampled while the JVM lived.

~~~text
java-process-pid=1735 main-java-thread-id=1
java-worker-0 JavaThreadID=19
java-worker-1 JavaThreadID=20

ps -L -p 1735:
PID   LWP    COMMAND
1735  1735   java
1735  1737   java
1735  1738   GC Thread#0
...   ...    ...
jcmd 1735 Thread.print (excerpt):
"main" #1 [1737] ... nid=1737 ...
~~~

**Observation:** a Java thread can have Java API thread ID 1 while the corresponding HotSpot-native \`nid\` is 1737 in this sample; multiple JVM internal Linux tasks existed even though our application created only two extra user threads. The transcript is a selective excerpt, not a complete JVM thread dump.

**Important:** JDK 21 used \`Thread.getId()\` (deprecated there but available in Java 17); Java Thread IDs, HotSpot \`nid\`, and Linux TIDs have distinct contracts. The specific numeric mapping depends on JVM implementation and platform. The example is **not the PetClinic gateway**. If \`javac/jcmd\` is absent, CI must record a separate Java lab skip rather than invent success; the C tests remain authoritative for the kernel task mechanism.

## 21. Differential diagnosis: evidence before a fix

**Scenario A — “Gateway has 32 processes.”** \`ps -T -p <pid>\` displays 32 rows with one PID and distinct SPID values. **Likely interpretation:** one multithreaded native JVM process, not 32 JVM replicas. Verify \`/proc/<pid>/task\`, process starttime and namespace; distinguish threads from service instances.

**Scenario B — “The service survived restart; PID is unchanged.”** A monitoring sample from 14:00 and another from 14:20 show PID 4200. **Alternative:** reuse after process exit. Compare boot ID, starttime, executable and supervisor history; a pidfd can close the race for future operations. Do not signal on stale PID alone.

**Scenario C — “The parent PID changed, so the process was replaced.”** Child PID remains but PPID changes. **Alternative:** reparenting following an ancestor exit; trace ancestry with time-aligned evidence. An orphan is not necessarily a zombie, and signal semantics belong later.

**Scenario D — “Java main thread ID 1 is Linux PID 1.”** Java's API ID is unrelated to namespace PID numbering. Correlate JVM \`nid\` and Linux TID if supported; then verify the host/namespace view.

**Scenario E — “Fork duplicated all memory instantly.”** Forked C integer values diverge after write; that is consistent with private writable mappings and COW, **not proof** of an eager full physical copy. Distinguish \`MAP_SHARED\` and COW; later memory labs can measure fault behavior.

**A disciplined incident response:** preserve the command, kernel version, namespace/boot, PID + starttime, parent/task samples, time ordering and exact tool options; propose a falsifying probe before changing configuration or restarting.

## 22. Senior/Staff-level engineering judgment and assessment

The following exercises intentionally demand mechanism, evidence, constraints and communication—not definitions.

1. Explain precisely why \`fork()\` creates an identity but \`execve()\` replaces an image. Describe two valid shell launch paths with different parent/PID topologies.
2. Draw a task graph for a JVM with one leader and three Linux workers. Label TGID, TIDs, PPID, PGID, SID, shared address space and native/Java ID distinction.
3. A supervisor sends \`SIGTERM\` to a numeric PID from a file created yesterday. Identify the race and propose an API/design that avoids it while respecting permissions and namespace scope.
4. Given two \`ps\` snapshots with a PPID change, list **three competing causes** before claiming the original process died.
5. Explain why the C integer test is compatible with copy-on-write while not proving actual page copies or memory usage.
6. Compare launching a service directly, via shell wrapper and via supervisor on correctness, traceability, signal forwarding and operational ownership, without teaching systemd's full lifecycle.
7. A HotSpot thread dump has \`nid=0x6c9\`. What evidence would you need before mapping that thread to a Linux TID and attributing a CPU spike?
8. Your container shows gateway PID 1, but host \`ps\` shows PID 11873. Is one tool wrong? Explain scope and what \`/proc\` observation would discriminate.
9. Challenge the claim “one WebFlux request = one native Linux thread” with a precise counterexample and a measurable verification strategy.
10. Propose a safe fault experiment that reveals reparenting without leaving orphaned processes or depending on a guessed PID 1 behavior.
11. Write a reproducible process-ancestry incident runbook with prediction, sampling limitations, rollback and why the data might be misleading.
12. Deliver a **45-second incident commander summary** and a **five-minute platform-engineer explanation** for the PID reuse scenario, clearly separating observed facts from hypotheses.

### Worked reasoning guide

1. Fork creates a new child task group and PID; exec changes the image in the existing process. Shell spawn+exec differs from explicit \`exec shell\` replacement.
2. Four Linux TIDs can share one TGID and mm; PPID describes process ancestry, PGID/SID job control, Java Thread IDs need not equal TIDs.
3. PID reuse creates a time-of-check/time-of-use hazard. Prefer supervisor-owned handles/pidfd where available, verify start identity and permissions.
4. Reparenting, observer PID namespace changes, stale/racing snapshots or different tool context; obtain timestamped identity provenance.
5. Different private C values show independent writable semantics. Physical page accounting requires later measurements.
6. Evaluate process ownership and restart/signal/race behavior; no universally best wrapper without constraints.
7. Convert \`nid\` correctly, verify same JVM PID/starttime, observe \`ps -L\` and timestamped CPU sampling; \`nid\` representation may differ across JVMs.
8. PID namespaces create different visible identifiers; verify NSpid, namespace inodes and observation context.
9. Async/event-loop processing and virtual threads break 1:1 assumptions; observe real request traces and native thread allocations.
10. Use bounded C subreaper with synchronized observations and explicit waits; no uncontrolled daemon creation.
11. Record environment, scope, negative cases, exact commands, partial observations and reversible corrective action.
12. Staff-grade answers state impact, causal boundary, evidence, alternatives, confidence and next discriminator.

| Mastery dimension | Familiarity is insufficient | Senior/Staff evidence |
|---|---|---|
| Task identity | Recites PID/PPID | Correctly explains PID, TID, TGID, PGID, SID, namespace and starttime with counterexamples |
| Ancestry | Draws a tree | Reconstructs fork/exec/reparent chronology despite snapshots and races |
| Sharing | Says “threads share memory” | Explains clone flags, COW, shared FD distinctions and relevant caveats |
| Experiments | Runs commands | Predicts, bounds, verifies, records alternatives and cleanup |
| Operational judgment | Guesses restart/threads | Avoids stale PID actions, chooses safer handles and least-invasive diagnostics |
| Communication | Explains to a peer | Delivers falsifiable explanation to engineers and incident command |

**Mastery is not certified** until a learner independently completes predictions, repeats experiments and defends the reasoning. Successful CI checks validate authored artifacts and bounded lab code—not human understanding.

## 23. Synthesis and precise handoff to Part 1.1.3

The reliable reusable model is:

**Linux task identity is scoped and temporal. Fork creates a new execution subject; clone can select shared resources; exec replaces a subject's program image; threads have individual TIDs under a common TGID; parentage can change; numeric PIDs can be reused.**

What remains unknown from this part: which thread is on CPU, runnable, sleeping or blocked; how scheduler queues affect latency; and how to distinguish CPU saturation from waiting. Those questions belong to **Part 1.1.3 — Runnable, sleeping and blocked: CPU time versus latency.**

No Part 1.1.3 manuscript or simulated completion was created here.

---

## Authoritative and evidence links

- [Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) — Part 1.1.2 scope contract.
- [Part 1.1.1 prerequisite](PART_1_1_1_LINUX_EXECUTION_V1.md).
- [Part 1.1.2 controlled experiment evidence](../../../evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md).
- [Companion Linux lab](../../../labs/1.1.2/identity.c), [bounded runner](../../../labs/1.1.2/run-local.sh) and [optional Java example](../../../labs/1.1.2/JavaThreadIdentity.java).
- [PetClinic exact source commit](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9).
- Reference: \`fork(2)\`, \`clone(2)\`, \`execve(2)\`, \`gettid(2)\`, \`proc_pid_task(5)\`, \`pidfd_open(2)\`, \`prctl(2)\` man pages. These references are supporting reading; this execution's runtime statements come from the recorded lab, not invented quotations.
