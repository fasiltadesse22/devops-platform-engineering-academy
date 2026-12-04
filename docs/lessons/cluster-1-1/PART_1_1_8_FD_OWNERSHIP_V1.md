# Part 1.1.8 — File descriptor tables, shared open files, pipes and sockets

**Production DevOps & Platform Engineering Academy · Cluster 1.1 · Chapter C03 · prerequisite Part 1.1.2**

**Authoritative scope:** [Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md). **Lab:** [reproducible owned Linux FD experiment](../../../labs/1.1.8/run-local.sh). **Evidence:** [runtime evidence and limitations](../../../evidence/cluster-1-1/part-1-1-8/EXECUTION_EVIDENCE_V1.md).

**Capability decision under V3.1:** isolated first-principles Linux lab (Strategy C), **not** an unverified replacement of PetClinic's inherited Java networking, Docker or course-stabilized process scripts. The numerical PID/FD values in diagrams are illustrative. Actual procfs observations must come from the executed laboratory and be classified as such.

**Core model:** Process FD table → kernel open-file description → file/pipe/socket object. `dup` and `fork` can share the description; `open` usually makes a new description; `exec` retains only the intended descriptors; `close` removes a reference, not necessarily the resource.

## 1. Incident: a restart leaves a socket or secret file unexpectedly open

Imagine a PetClinic helper that starts a subprocess and unintentionally lets that child inherit a database-credential file or a listening socket. The helper exits; another process still has an open descriptor. Operators ask why the resource is not released, why a file can be removed while disk blocks remain allocated, and why two processes both show descriptor `7`. None of these can be diagnosed using only "PID exists" or "TCP port open."

Our goal is to reconstruct the **kernel ownership graph** rather than memorize `lsof`. We need to know which process descriptor-table entry references which **open-file description**, how that description reaches a file, pipe or socket object, and how `dup`, `fork`, `exec` and `close` transform the graph. A useful incident report identifies an exact PID plus starttime, FD number, target and provenance; it never assumes an FD number is globally unique or a single socket means one HTTP request.

## 2. Prerequisite recovery and the three-layer mental model

Part 1.1.2 introduced process identity and `/proc`. Parts 1.1.4–1.1.5 established signal/exit/reaping behavior and ownership. Part 1.1.7 distinguished application readiness from PID liveness. The new mechanism is a separate namespace of **per-process handles**.

There are at least three distinct identities: **(1) process file descriptor** — an integer index in one process's descriptor table; **(2) system-wide open-file description** — Linux kernel state created by an `open` (or relevant creation operation), with current file offset and file-status flags; **(3) underlying object** — filesystem inode, pipe kernel buffer or socket endpoint. An FD is a handle, not the file itself. Two different FDs may reference one description; two descriptions may reference the same inode.

Keep process ID and descriptor number together as the diagnostic key: `(PID, instance identity, FD)`. PID reuse and process exit can invalidate later observations; do not equate an old `/proc/PID/fd/7` snapshot with the same resource forever.

## 3. A file descriptor table is per process, not global

At process creation the operating environment typically gives standard streams `0` (stdin), `1` (stdout) and `2` (stderr), though any may be closed or redirected. Other descriptors are nonnegative integers returned by kernel APIs. Allocation generally selects the lowest available integer, subject to kernel API and process state; the same integer can be open simultaneously in unrelated processes for unrelated resources.

A descriptor table entry points to an open-file description and holds **descriptor-specific flags**, especially `FD_CLOEXEC`. The process may have many entries pointing to one description. The kernel tracks table references and applies close semantics for each entry independently. Descriptor slots may be reused after close; never save an FD number from process A and pass it to process B as though it identifies the same kernel object.

The lesson lab prints each created FD and the owning PID. Values vary with Python interpreter, shell, CI runner and concurrent opens. The numerical values are **observations**, not contractual magic constants.

## 4. The full pointer graph: table entry, description, inode

For a regular file, a useful approximation is:

```text
Process A: FD 4 ─┐
Process A: FD 9 ─┼──> open-file description X
                 │       current offset = 4
                 │       file status flags (O_RDONLY, ...)
                 └──────────────────────────> inode I (via description X)

Process A: FD 11 ────> open-file description Y
                            offset = 0 ────> same inode I

Process B: FD 4 ─────> some other description Z ──> unrelated object
```

This is a causal model, not a claim to depict internal C struct layout exactly. In Linux, a kernel `struct file` broadly embodies the open-file description. A filesystem inode describes the persistent object identity at that layer; different pathnames may lead to the same inode via hard links. Paths are not an infallible resource key after rename/unlink, bind mounts, namespace changes or permission boundaries. Conversely, a pipe or socket does not behave like a seekable file merely because it has an FD.

**Prediction:** when process A reads through FD 4, FD 9 sees the updated offset because both reference description X. FD 11 starts at its own offset because it represents a separate `open`.

## 5. open(): constructing a new open-file description

`open(path, flags, mode)` resolves a path under the calling task's filesystem context, enforces access controls, and obtains a descriptor for a newly created open-file description. In a normal `open` of a regular file, two independent calls create distinct open-file descriptions even when the path and inode are identical. Each starts with its own current file offset. Flags such as `O_APPEND`, `O_NONBLOCK` (where relevant) and access mode are **file-status** properties of the description; `O_CLOEXEC` requests a descriptor close-on-exec property.

A successful path lookup is not an authorization bypass; directory permissions, mount policies, process credentials, file permissions and namespace affect it. If the path is deleted while a description remains open, the object can remain accessible through its descriptor until the final relevant reference goes away. The path string can change without changing the description's underlying object.

**Illustration:** `fd1=open("log")`, `fd2=open("log")`. Both have the same inode but different offsets. Reading two bytes from fd1 does not advance fd2. Do not decide whether two descriptors share an open-file description solely because `readlink /proc/PID/fd/N` displays the same pathname.

## 6. dup(), dup2(), dup3(): creating aliases rather than new opens

`dup(oldfd)` allocates a new descriptor-table entry that references the *same open-file description*. It shares the file offset and file-status flags with the original. The new FD has its own descriptor flags: plain `dup` normally creates it without `FD_CLOEXEC` even if the original descriptor had close-on-exec enabled. `dup2(oldfd,newfd)` atomically replaces the target descriptor if needed and points it at the original description, which matters when redirecting stdin/stdout/stderr without an unsafe close-and-open race. If `oldfd==newfd`, `dup2` returns it unchanged. `dup3` additionally accepts `O_CLOEXEC` and rejects oldfd equal to newfd. Check the actual platform.

A common shell redirection builds on related operations: redirect FD 1 to a file; a forked child can inherit the redirected description; closing the parent's source FD does not close the child's handle. A pipe chain uses a combination of `pipe`, `fork`, `dup2`, descriptor closes and `exec`. The exact shell implementation may vary.

**Lab A:** read `AB` through the original FD and `CD` through its alias, observe `pos=4` on both; read `AB` through a distinct open and observe independent `pos=2`; close the original and continue reading `EF` through the alias. This observation directly falsifies "every FD has an independent offset".

## 7. File position, file status flags and descriptor flags are different

The file position is generally an offset for a **seekable** open-file description. `read`/ordinary `write` advance it; `lseek` can change it, and `pread`/`pwrite` use explicit offsets without changing that shared position. For pipes and stream sockets, `lseek` typically fails with `ESPIPE`: `fdinfo` may list `pos` but interpreting it as a meaningful byte index for a stream would be wrong.

**File-status flags** live with the open-file description and may be observed or modified using `fcntl(F_GETFL/F_SETFL)` as allowed; examples include `O_NONBLOCK` and `O_APPEND`. **Descriptor flags** live with an entry in the owning process's descriptor table and use `fcntl(F_GETFD/F_SETFD)`; the key example is `FD_CLOEXEC`. Setting close-on-exec for one alias does **not automatically set it on all aliases**. `O_CLOEXEC` is an atomic creation-time request that avoids a common race in multi-threaded code.

When triaging a leak, first determine which flags were in force at **creation and execution time**, rather than assuming a later `fcntl` call happened before another thread spawned a child.

## 8. Reference counts: when close() does and does not free the kernel object

`close(fd)` removes a descriptor-table entry. It does not necessarily dispose of the underlying open-file description or inode/socket/pipe object because other descriptors or references may remain. `dup` creates an additional reference; `fork` can create references in another process. Some kernel operations may retain references temporarily while an I/O operation is in progress. The lifetime of a mapped file or pinned object can also involve references outside the obvious FD table.

A correct practical rule is **closing one alias ends that alias's access; it does not guarantee the resource disappears**. Conversely, after the last relevant writer handle to a pipe closes, a reader eventually sees EOF after buffered data drains. Closing an FD can fail or report errors related to previous writes on some filesystems; retrying `close` blindly is unsafe because the descriptor number may already have been released and reused. This lesson does not attempt a full filesystem durability or writeback contract.

**Incident example:** A log file is unlinked and disappears from directory listings but disk usage stays high. A process may still hold its open description. Use a PID-scoped descriptor inspection rather than attempting uncontrolled process termination.

## 9. fork(): a new table can point to shared descriptions

`fork()` creates a child with its own descriptor table. Inherited table entries generally reference the **same** open-file descriptions as the parent's entries, so reads and offset changes can affect what the other process sees. Process A FD 5 and process B FD 5 are numerically equal by inheritance, yet they are two *table entries* in distinct processes. They share the description unless one process replaces its entry with a separate open.

The lab uses `os.fork()` for one disposable child and a regular file containing `ABCDEFGH`. The child reads `AB`, reports its PID and inherited FD number through a private pipe, then exits. The parent `waitpid`s that exact child and next reads `CD`. This proves an inherited shared offset for this run. It does not establish arbitrary sharing between all processes, and it does not require a production JVM.

In a multi-threaded parent, fork/exec correctness is more subtle: only the calling thread continues in the child and only async-signal-safe work is appropriate until exec in many POSIX contexts. We keep the demonstration single-threaded and bounded.

## 10. execve(): same process identity, replaced program, selective FD survival

`execve` replaces the calling process's executable image; it does **not** create a new PID. Descriptors without the close-on-exec flag normally survive and still reference their open-file descriptions. Descriptors with `FD_CLOEXEC` are closed during successful exec. This enables intentional stdin/stdout/stderr redirection and controlled socket passing, but also creates accidental secret-file and socket leaks when descriptor inheritance is not restricted.

Modern Python creates new descriptors as non-inheritable by default (PEP 446). In the lab, a child launched to exec a new Python program cannot `fstat` a pipe FD with close-on-exec set. After the parent explicitly marks its owned FD inheritable and launches the same child with the intended inheritance behavior, the child reports the same pipe target. This is a controlled reproduction of **the exec boundary**; Python's `subprocess` may use `posix_spawn` or fork internally, so do not label its implementation as a guaranteed fork path.

**Adversarial question:** If a parent has FD 8 with CLOEXEC set and then duplicates it to FD 9 using plain dup, can FD 9 survive exec? Yes, because descriptor flags belong to each entry. Correctly setting the original alone does not protect its new alias; choose atomic creation/dup operations and a deliberate pass-through policy.

## 11. Designing a secure fork/exec handoff

A subprocess should inherit only the specific input/output handles it requires. A minimal policy is: create new handles close-on-exec by default; explicitly pass a small allowlist; arrange stdin/stdout/stderr intentionally; close unused pipe ends in parent and child; verify no unrelated file descriptor escapes. The safe mechanics vary by language/runtime and include `O_CLOEXEC`, `SOCK_CLOEXEC`, `pipe2(O_CLOEXEC)`, `dup3(O_CLOEXEC)`, `posix_spawn` file actions and managed process APIs.

Security consequences include leaking an inherited listening socket, holding open a deleted secret file, preventing a pipe reader from seeing EOF, or allowing a child to write into an unexpected log. A process's FD table is not an authorization boundary for another process: possession of a valid FD can carry authority to an already opened resource.

**Rollback criterion:** If introducing a new child launcher breaks an existing descriptor handoff, compare the original allowed handle set, not just exit code. This part does not alter PetClinic's `managed_process.py`, because it already uses identity-aware procfs and pidfds for a distinct process-ownership problem.

## 12. Pipes: two FDs to one bounded byte stream

`pipe()` creates a one-way byte stream with a read endpoint and a write endpoint, each represented by an FD. On Linux `/proc/PID/fd/N` often shows `pipe:[inode]` for both ends. The kernel holds buffered bytes; readers block (or receive EAGAIN in nonblocking mode) when no data is available and a writer remains; readers receive EOF after all writers close and buffered data is consumed. A write to a pipe without any readers generally causes SIGPIPE or an `EPIPE` error, depending on signal handling.

The pipe **does not preserve independent application-message boundaries**. Writes of size at most `PIPE_BUF` can be atomic with respect to interleaving among writers, but that does not make each `read` return exactly one original `write`. Avoid treating pipe data as a sequence of structured records unless a framing protocol is specified.

**Lab D:** write `HELLO`, read `HE`, duplicate the read end, close the original reader, then read `LLO` from its alias; close the writer and observe EOF. Both ends identify the same pipe object, but they are still different access directions and distinct descriptor entries.

## 13. Why unused pipe ends must be closed promptly

Consider a parent that creates a pipe and then forks two children to connect a producer to a consumer. If the parent accidentally retains a copy of the write endpoint, the consumer may never observe EOF, even after the producer exits. If a forked child inherits the consumer's read endpoint unnecessarily, the producer may fail to detect that the intended reader has gone away. Correct cleanup requires accounting for **every process's** relevant handle, not simply closing one FD in the original parent.

The mechanism is a reference-lifetime problem: the kernel cannot know your application intended that one child to be the "last writer" until all copies are actually closed. This is an excellent causal model for diagnosing stuck shell pipelines, log collection and supervised processes.

**Failure injection idea:** deliberately keep a writer alias open in a disposable child, observe the blocked reader with a hard timeout, then close that alias and confirm EOF. The default automated lab covers the safe EOF case without leaving a hanging child; a timed negative test can be added later without affecting shared processes.

## 14. Sockets: listening endpoint, connected endpoint and accepted FD

A socket FD references a kernel socket object. A TCP listening socket is bound to an address/port and receives connection attempts; `accept` returns a **new connected socket FD** for one accepted connection. The listener generally remains open for additional accepts. The client socket and server accepted socket are separate socket objects, so their `socket:[inode]` targets are typically different in the Linux proc view. This lesson is about FD ownership, **not** complete TCP state transitions.

An HTTP/1.1 keep-alive connection can carry multiple sequential requests, and HTTP/2 can multiplex streams. Consequently **one socket does not equal one request**. A single HTTP request can also involve several downstream connections or sockets; do not derive request count from an FD snapshot.

**Lab E:** bind a disposable loopback listener to ephemeral port 0, connect one local client, accept it, inspect three distinct socket FD targets, send two bounded byte messages across the same accepted connection, and close all sockets. These are raw TCP bytes rather than two HTTP requests; they demonstrate reuse of a connected socket, not HTTP framing semantics.

## 15. Other FD-backed kernel objects: eventfd, epoll and anon_inode

Not every FD resolves to a regular inode on disk. Linux exposes descriptors for event notification objects, `eventfd`, `timerfd`, `signalfd`, `epoll`, inotify and other kernel interfaces. Procfs symlinks can include `anon_inode:[name]`, `pipe:[number]` and `socket:[number]` forms. A process may be waiting on one of these objects even if it holds no ordinary open files.

`/proc/PID/fd` is a diagnostic projection, not an exhaustive API guarantee for every possible observer under all namespace and permission configurations. Open FDs can change between listing and inspection; a numeric FD may be reused; kernel/pid namespaces and permission controls can block inspection.

For PetClinic, a JVM can hold sockets, JAR files, log descriptors, event-loop poll FDs, pipes and other runtime handles. Inspecting a single `lsof` row cannot identify its application-level role without correlating code, process identity, mount namespace and active traffic.

## 16. /proc/PID/fd and fdinfo: turn the model into observations

On Linux, `/proc/<pid>/fd/N` is normally a symlink describing the object visible through descriptor N; `readlink` returns path, pipe inode, socket inode or special object notation. `/proc/<pid>/fdinfo/N` exposes fields such as `pos`, `flags`, `mnt_id` and `ino` (with interface/version qualifications). `pos` is decimal for a file offset; `flags` is conventionally rendered in octal and may encode close-on-exec. `mnt_id` ties back to mount information; `ino` is an inode identifier in the relevant context.

A correct inspection includes the exact PID and process-instance provenance, FD number, `readlink` target, `fdinfo` fields, time and command. In the lab:

```sh
# In a disposable process only, with permission to inspect it:
ls -l /proc/$PID/fd
readlink /proc/$PID/fd/$FD
cat /proc/$PID/fdinfo/$FD
# Optional, if installed:
lsof -nP -a -p "$PID" -d "$FD"
```

`lsof` provides a convenient joined view of process handles but is a user-space snapshot with its own parsing and permission limits. In CI it may be absent: record **BLOCKED optional lsof**, do not silently replace it with invented output or fail the primary procfs lab.

## 17. An inode match does not prove shared file offsets

Two independent calls to `open("same-file")` can reference the same inode while maintaining distinct kernel open-file descriptions and offsets. By contrast `dup` and `fork` refer to the same description and share position (for seekable files). Therefore an inode equality test is **necessary for some diagnoses but insufficient** to prove shared description identity.

The lab combines controlled operations and observations: the source code deliberately invokes `dup` and `fork`, while the observed position changes corroborate the expected sharing. On Linux, `kcmp(KCMP_FILE)` may compare open-file descriptions across descriptors, but its access checks and environment restrictions make it inappropriate as a default unprivileged CI requirement. Some offset patterns may also arise coincidentally: do not infer that two FDs share an OFD only from one equal `pos` snapshot.

**Falsifier:** introduce an independently opened description pointing at the same file inode and demonstrate its offset stays at zero while the duplicated pair reaches four. This directly distinguishes file identity from description identity.

## 18. Race conditions: listing FDs is not an atomic snapshot

Between `ls /proc/PID/fd`, `readlink`, and `cat fdinfo`, a multi-threaded process may close a descriptor and immediately reuse the integer for a different object. This is a **time-of-check/time-of-use** problem. A reused PID amplifies the ambiguity if the inspected process exits and another instance acquires the number.

A safer operational procedure: identify the correct owned process instance (PID plus starttime, JAR identity or a pidfd where appropriate), capture related FD data close together, record timestamps, repeat and correlate with application workload. Never conclude a continuously increasing count proves a memory leak without sampling over enough time and distinguishing normal connection churn. Avoid attaching intrusive tools to production without authorization.

`/proc` visibility and `lsof` can be blocked by security settings, hidepid, differing namespaces or permissions. Record the exact limitation instead of broadly weakening access controls or running everything as root.

## 19. select and poll: readiness notification uses FD numbers

`select`, `poll`, `epoll` and related APIs allow one process to wait for I/O readiness across sets of descriptors. A socket FD can be reported readable when a connection or data is available, but **readable does not necessarily mean an HTTP request is complete**. `select` uses an `fd_set` representation with platform constraints such as `FD_SETSIZE`; `poll` accepts an array of descriptor entries; Linux `epoll` tracks interest in FD-related objects and provides a scalable notification interface.

This is a **preview**, not a full event-loop or edge-triggered tutorial. A reactor such as Netty can maintain listener, accepted connection, eventpoll and file handles in a JVM. Kernel descriptor ownership explains why incorrect close or inheritance can surface as surprising event-loop behavior.

**Mastery question:** Does `poll` readiness tell you that Gateway has fully processed one HTTP request? No. It tells the caller that a registered descriptor meets the specified I/O readiness condition at a point in time; application protocol framing, handler execution and downstream availability remain separate.

## 20. PetClinic mapping: inherited infrastructure versus kernel capabilities

The PetClinic fork uses Java networking and Spring Cloud Gateway and inherits deployment/observability configurations. Its existing course-stabilized `scripts/run_all.sh` launches JARs; `scripts/managed_process.py` reads `/proc/PID/stat` and `/proc/PID/cmdline` and uses pidfds to safely signal only recorded owned processes. This **does not make it a file-descriptor leak detector** or a demonstration of JVM open-file descriptions. Do not confuse pidfds used for process-instance signaling with the JVM's sockets or opened JAR files.

**V3.1 capability inventory:** Java/Spring service networking is inherited framework/application behavior; owned launcher scripts have course modifications; kernel FD tables are operating-system mechanisms, not PetClinic configuration to be rebuilt; production JVM FD counts have not been newly sampled for this lesson. The correct strategy is **C: isolated first-principles experiment**, followed by source-grounded mapping. Strategies A/B/D/E remain available for later infrastructure capabilities when an actual replacement boundary is justified.

**No PetClinic files are removed or replaced.** There is no sensible Dockerfile or Compose replacement contract in this particular FD-table lesson, and replacing them now would prematurely cross upcoming roadmap topics.

## 21. Lab protocol: limits, safety and predicted results

Run `bash labs/1.1.8/run-local.sh` on Linux with a mounted procfs and Python 3. The shell runner checks OS and procfs prerequisites; the Python lab uses a temporary private directory, one child created by `fork`, a separate subprocess executing a tiny FD probe, one pipe and a loopback TCP listener on an ephemeral port. It closes owned handles and removes its temporary files. No root permissions, shared service shutdown, global process matching or FD exhaustion are required.

Predictions: duplicate descriptors share offset; independent opens do not; an inherited fork FD shares offset despite a new PID; CLOEXEC prevents passing a descriptor across exec unless explicitly allowed; alias closing doesn't end a pipe reader; listener/accepted/client sockets have distinct targets; `fdinfo` reports position/flags/inode for an owned regular file.

**Evidence contract:** record actual CI URL, kernel/Python version, generated PIDs/FD numbers, captured JSON scenario fields and optional lsof status. Expected values (like offsets 4 and 6) are hypotheses until the test completes. A passing Python runner establishes toy Linux kernel semantics under that CI environment only—not PetClinic production FD behavior.

## 22. Lab A–B: source-linked duplication and fork evidence

**A — dup/open:** read eight-byte file in a controlled sequence. Compare `/proc/self/fdinfo` positions of an original FD, duplicate and independent open. Close original; continue via duplicate. Capture read bytes and offsets. Negative case: matching pathname/inode alone does not imply description sharing.

**B — fork:** fork a child, have it read exactly two bytes via inherited FD, write its evidence to an owned pipe and exit; parent waits on exact child and reads two more bytes from inherited description. Capture two distinct PIDs and same FD number plus shared offset. Negative case: two independently created processes using FD number 3 do not necessarily share anything.

Maintain small bounded messages, explicit `waitpid` and cleanup; do not introduce a daemon, background process with no owner, or a global signal. The exact FD numbers and PID values will differ between runs.

## 23. Lab C–D: CLOEXEC boundary and pipe EOF

**C — exec:** create an owned pipe, verify its write FD is initially non-inheritable; launch the controlled Python probe in a new program image and see that `fstat(fd)` fails. Mark exactly that descriptor inheritable and repeat, observing the same pipe target. This establishes the role of close-on-exec with subprocess execution, not a guarantee about subprocess's specific fork-versus-posix_spawn internals.

**D — pipe:** create read and write ends, duplicate the read descriptor, write `HELLO`, read in chunks, close the original read end, read remaining data through alias, close writer, observe EOF. Identify `pipe:[inode]` on both endpoints while open. Negative case: a retained writer copy suppresses EOF; explain the ownership graph without leaving a blocked reader.

In both cases the child is created solely by the lab, runs without privileges and receives only intentionally selected handles. A leaked descriptor across exec would be a real class of resource-ownership fault, not merely a formatting issue.

## 24. Lab E–F: loopback socket identity and procfs evidence

**E — socket:** one listener on `127.0.0.1:0`, one client, one accepted connected socket. Inspect all three `/proc/self/fd` targets while open. Exchange two one-byte messages across the same accepted socket. This disproves "each write needs its own socket" and supports, but does not directly simulate, higher-level connection reuse.

**F — procfs:** create a regular file in the lab's temporary directory, collect `fdinfo` `pos`, `flags`, `mnt_id` and `ino` as available, and compare the symlink target to the exact owned file. If `lsof` is installed and permitted, execute a restricted `lsof -nP -a -p PID -d FD` query. If unavailable, emit a clearly labeled BLOCKED optional observation rather than failing the more important procfs path.

No real PetClinic JVM socket listing is produced; its configuration is only read for architectural mapping. Deeply explaining TCP connection state and per-request routing is reserved for Cluster 1.3.

## 25. Failure diagnosis: descriptor leak, held pipe, orphan socket and false inferences

**Case 1: leaked child FD.** Child unexpectedly inherited a log or secret descriptor, so the file remains open. Falsify using `/proc/child/fd` with correct child instance identity and safe permissions, inspect CLOEXEC/pass-through policy, then fix creation or exec boundary rather than killing random children.

**Case 2: pipeline never gets EOF.** A parent still holds the write end. Enumerate all copies across owned processes; close only the incorrect owner and check EOF. Merely terminating the intended producer may be insufficient.

**Case 3: socket count increases.** Could be connection churn, intentional pooling, long-lived clients, leaked accepted handles, network backpressure or a failure to close. A single FD count doesn't identify the cause. Compare snapshots and correlate with traffic, process identity and socket role without crossing into unauthorized production inspection.

**Case 4: 'same FD 7' in two processes.** This alone says nothing about shared object identity. Check whether fork/FD passing occurred and compare targets, flags, offsets and provenance.

**Case 5: 'same inode' means same OFD.** False. Independent opens share inode yet have separate offsets. `dup` and fork semantics explain sharing.

**Case 6: application closed FD but object survived.** Other aliases, child inheritance or other references may keep it open. This is not automatically a kernel leak.

## 26. Staff-level architecture decision: observe before changing limits or deployment

A premature fix to a production "Too many open files" incident is often to increase `LimitNOFILE` without locating a leak. That can postpone failure but does not correct unbounded handle growth. We explicitly defer limit mechanics to 1.1.9. For the present part, build a resource-ownership hypothesis: how many descriptors are expected per listener, client connection, log file and application thread? Which objects can be shared through dup/fork? Which handles survive exec? Which belong to the host JVM versus a container namespace?

A reversible investigation first captures baseline FD counts and object types at known traffic levels, then a bounded trend and a hypothetical leak path. Avoid intrusive probes on a shared system without consent. A safe code/config fix must preserve service contracts and be validated with controlled tests and resource accounting.

**Communication standard:** "The Gateway PID had N FDs" is a raw observation; "N descriptors are leaked" is an inference requiring trend and ownership evidence; "We verified no excessive inheritance to subprocess Y" requires an explicit controlled process launch. Label all three correctly in the incident report.

## 27. Independent mastery and falsifiable predictions

**Question A:** Two descriptors point to the same pathname. Must their offsets move together? **Answer:** no; separate opens create distinct descriptions. **Question B:** Child inherits FD 5 on fork. Is FD 5 a global object ID? **Answer:** no; the child has a new table entry referencing a shared description. **Question C:** One duplicate is closed. Does the other become unusable? **Answer:** no, unless its own reference has been closed or invalidated.

**Question D:** Original descriptor has CLOEXEC and is duped with plain dup. What survives? **Answer:** descriptor-specific flags are not automatically propagated, so the new alias can be inherited if allowed. **Question E:** Last writer closes after 'HELLO' buffered. Does the reader return EOF before reading bytes? **Answer:** buffered data remains readable; EOF follows draining it. **Question F:** A listening socket accepted three connections. Is each HTTP transaction exactly one FD? **Answer:** no; connection and request are different abstractions.

**Hands-on rubric:** draw a descriptor graph with at least two processes, multiple aliases and a shared inode; predict offsets after precise operations; identify which close causes EOF; show exec retention for one allowed and one disallowed FD; interpret `fdinfo` and optional lsof without misattributing ownership; propose a safe production observation with no broad signaling. Correct quiz clicks alone are not mastery.

## 28. Operational decision table and reconstruction exercise

| Observation | Supported conclusion | Unsupported leap | Next safe probe |
| --- | --- | --- | --- |
| Same numeric FD in two PIDs | Same integer labels | Same kernel object | Correlate target and inheritance |
| Two FDs with same pathname | Same-looking path | Same open description | Reproduce offset coupling |
| Original FD closed, alias still reads | Another reference remains | Kernel retained a leak forever | Inspect aliases and lifetime |
| `pipe:[I]` at two FDs | Both refer to pipe object | Both can read/write interchangeably | Check access mode and EOF |
| `socket:[I]` listener and new accepted FD | Socket resources exist | One request per socket | Check application protocol |
| `fdinfo pos` unchanged | Observed offset unchanged | No reads happened anywhere | Correlate I/O sequence, pread |
| `lsof` permission error | Inspection blocked | No FDs exist | Record permission/namespace |
| FD count grows | Number of visible handles increased | Leak root cause found | Time-series and workload correlation |

**Reconstruction task:** You're given two process IDs and the same FD number, plus equal `readlink` paths. State three competing object graphs consistent with that data (distinct opens to same inode, fork-shared description, reused descriptor at different sample times). Design a falsifying experiment without modifying shared workloads.

## 29. Evidence freeze, rebuilding assessment and handoff to 1.1.9

The permanent learning result is a distinction: **descriptor-table identity ≠ open-file description identity ≠ underlying resource identity**. Verify the full manuscript is present in the Visual Textbook; register Part 1.1.8 in the existing typed registry; link the actual Linux lab, outputs and CI URL; preserve the blocked/unchecked classifications for external environments.

The controlled-rebuilding assessment is deliberately negative for this part: PetClinic's Java networking, Docker/Compose and course-built process scripts are not the right replacement boundary for studying Linux FD tables. Keep inherited and earlier course-built behavior, use a disposable experiment and document why. Later parts can evaluate source-grounded real JVM FD mapping and limits, with separately justified engineering changes.

**Next Part 1.1.9 — Limits, ulimit inheritance and FD exhaustion.** It can use this lesson's ownership graph to explain why raising limits blindly is not a root-cause fix. Part 1.1.10 will later map socket/FD ownership onto actual PetClinic request paths; detailed TCP remains in Cluster 1.3.

## Linux reference manuals and provenance

- [open(2) — open-file descriptions, descriptor and status flags](https://man7.org/linux/man-pages/man2/open.2.html)
- [dup(2) — descriptor aliasing and dup2/dup3 semantics](https://man7.org/linux/man-pages/man2/dup.2.html)
- [fork(2) — inherited descriptors and shared descriptions](https://man7.org/linux/man-pages/man2/fork.2.html)
- [execve(2) — process-image replacement and close-on-exec](https://man7.org/linux/man-pages/man2/execve.2.html)
- [pipe(7) — EOF and descriptor lifetime](https://man7.org/linux/man-pages/man7/pipe.7.html)
- [proc_pid_fdinfo(5) — pos, flags, mnt_id and ino](https://man7.org/linux/man-pages/man5/proc_pid_fdinfo.5.html)

The installed target's kernel and manual version control exact behavior. The bounded CI lab verifies its own kernel mechanisms; it does not infer production PetClinic JVM observations or learner mastery.
