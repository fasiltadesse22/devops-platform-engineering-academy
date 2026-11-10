# Part 1.1.2 — Linux task identity laboratory evidence V1

**Execution date:** 2026-11-10 (captured in current execution session).  
**Environment:** isolated Debian GNU/Linux 13 (trixie) container, Linux kernel 6.18.57 x86_64, GCC 14.2.0, Bash, GNU procps, pstree, and OpenJDK 21.0.12.1. Effective UID 0 **inside sandbox only**; do not extrapolate production privileges. Observer PID namespace/host virtual machine are not fully enumerated.  
**PetClinic source:** [fork@e8b747ab522721076cacb5cf688eb8a54ba8c5c9](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9), **source-inspected, not built or launched**. No changes to fork.  
**Artifacts:** [identity.c](../../../labs/1.1.2/identity.c), [run-local.sh](../../../labs/1.1.2/run-local.sh), [JavaThreadIdentity.java](../../../labs/1.1.2/JavaThreadIdentity.java).

## Experiment protocol

Each experiment was bounded by at most three worker pthreads, two temporary descendant processes and 1–2 seconds of sleep, with explicit waits/joins. No PID exhaustion, fork loops, global privilege changes, production services, external APIs or secrets. Local C source compiled with:

~~~bash
cc -std=c11 -Wall -Wextra -Werror -O0 -pthread identity.c -o identity
bash run-local.sh
~~~

The runner compiles to \`mktemp -d\`, captures process output, checks explicit invariants, uses timeouts for process test modes, and deletes the directory. It intentionally treats \`ps\` and procfs enumeration as **snapshots**, not immutable histories. Sample IDs below are ephemeral.

## Actual output — fork and address-space independence

~~~text
=== Environment ===
Linux 6.18.57 x86_64 GNU/Linux
0
=== fork with private data ===
fork-parent pid=1569 ppid=1567 pgid=1567 sid=1549 tid=1569
fork-child pid=1570 ppid=1569 pgid=1567 sid=1549 tid=1570
fork-child private_value=99
fork-parent private_value=42 child=1570
~~~

**Prediction:** a child gets a different PID while its PPID references parent, and ordinary private C variable writes diverge after fork.  
**Observation:** child PID 1570, PPID 1569; parent and child retained PGID/SID 1567/1549; child value 99, parent 42.  
**Interpretation:** fork created a distinct child while preserving process-group/session membership for this test. This does **not** measure COW faults, physical memory duplication, or general shared mappings.  
**Negative case:** MAP_SHARED memory can behave differently. **Verification:** explicit grep checks of both values succeeded. **Safety:** parent used waitpid to reap child.

## Actual output — fork then exec continuity

~~~text
=== exec retains process ID ===
before-exec pid=1576 ppid=1575 pgid=1573 sid=1549 tid=1576
after-exec pid=1576 ppid=1575 pgid=1573 sid=1549 tid=1576
verification: before/after exec PID equal: 1576
~~~

**Prediction:** exec image replacement preserves same PID in the single-threaded child.  
**Observation:** PID unchanged at 1576. **Interpretation:** image replacement, not separate process creation. **Negative case:** failed exec returns to old image or can fail after teardown in rare cases; not observed. **Verification:** runner parses before/after PID and asserts equality. This experiment extends the Part 1.1.1 prerequisite.

## Actual output — Linux task/thread identities

~~~text
=== per-thread TIDs and task directory ===
    PID    SPID    PPID STAT COMMAND
   1587    1587    1550 Sl   identity
   1587    1589    1550 Sl   identity
   1587    1590    1550 Sl   identity
   1587    1591    1550 Sl   identity
/proc/1587/task: 1587 1589 1590 1591
thread-leader pid=1587 ppid=1550 pgid=1549 sid=1549 tid=1587
thread-worker-0 tid=1589 tgid=1587
thread-worker-2 tid=1591 tgid=1587
thread-worker-1 tid=1590 tgid=1587
thread-task-count=4 shared-counter=3
~~~

**Prediction:** 3 pthread workers + leader share getpid/TGID 1587 but have distinct TIDs; atomic counter increments are visible across workers.  
**Observation:** four tasks /proc/self/task; SPID/TIDs 1587,1589,1590,1591; one PID 1587; atomic count 3.  
**Interpretation:** one process/thread group with independently schedulable tasks. **Negative case:** a task can exit between \`ps\` and \`ls\`, so independent snapshots may differ. **Verification:** barrier and 2-second bounded sleep held workers alive; program asserts count 4 and counter 3. No claim about PetClinic request concurrency.

## Actual output — subreaper-mediated reparenting

~~~text
=== deterministic subreaper reparenting ===
subreaper-watcher pid=1599 ppid=1597 pgid=1597 sid=1549 tid=1599
grandchild-before pid=1601 ppid=1600 pgid=1597 sid=1549 tid=1601
intermediate-parent pid=1600 ppid=1599 pgid=1597 sid=1549 tid=1600
grandchild-after pid=1601 ppid=1599 pgid=1597 sid=1549 tid=1601
subreaper-reaped-grandchild=1601
verification: grandchild reparented to designated subreaper
=== all bounded checks passed ===
~~~

**Prediction:** after intermediary exit, child PID persists but PPID moves to configured ancestor subreaper.  
**Observation:** same grandchild PID 1601, PPID changes 1600 → 1599; watcher reaps child.  
**Interpretation:** ancestry is temporal, reparenting is not process replacement. **Negative case:** without configured subreaper, adoption destination can differ. **Verification:** sync pipe forces initial sample before middle exit; script asserts grandchild PID equality and new PPID equals watcher. No deliberately abandoned daemon.

## Actual standalone Java observation

A separate Java class was compiled on **OpenJDK 21** (PetClinic's declared Java 17 baseline was *not* built). The class uses \`Thread.getId()\` for 17-compatible demonstration (deprecated by Java 21). The second execution captured:

~~~text
java-process-pid=1735 main-java-thread-id=1
java-worker-0 JavaThreadID=19
java-worker-1 JavaThreadID=20

ps -L -p 1735:
PID    LWP  COMMAND
1735   1735 java
1735   1737 java
1735   1738 GC Thread#0
1735   1739 G1 Main Marker
... [additional Linux tasks omitted]

jcmd 1735 Thread.print (excerpt):
"main" #1 [1737] ... nid=1737 ...
~~~

**Interpretation:** Java API thread ID 1 did not equal native Linux TID 1737 in this HotSpot sample. The JVM has internal native tasks beyond two intentionally created application workers. A complete JVM map was not compiled or asserted; the output is abbreviated. Java PID 1735 is not a PetClinic service PID. A JVM-specific \`nid\` format and its radix must be interpreted for the inspected JVM/version.

## Evidence gaps, safety, limitations

- **Not observed:** forced PID reuse, pidfd signaling, arbitrary clone3 flag behavior, shared FD offset experiment, physical COW page-fault counts, namespace creation, persistent systemd or container process topology, Linux scheduler traces.
- **Not PetClinic:** no Maven build, runtime API gateway PID, Config Server pin, dependency startup, HTTP readiness or JVM dumps of PetClinic.
- **Not production:** sandbox UID 0 and ephemeral process IDs are unsuitable for privileges/identity assumptions elsewhere.
- **CI reproducibility:** the committed C lab is run through the academy GitHub Actions quality gate. The status/URL should be added to progress once that run actually passes. Do not claim it beforehand.
- **Cleanup:** source directory remains, generated binary/temp logs removed after script; all descendants explicitly waited/reaped.
- **Misleading observation risks:** procfs snapshots are not synchronized, names/argv can change, PID namespaces scope identifiers, thread exit changes task directory, and an old numeric PID can be reused.

## Verification checklist for an independent learner

Run in a disposable Linux environment, record \`uname -srmo\`, \`id -u\`, output timestamps, source SHA, process namespace/boot context, compilation flags and actual exit status. Confirm fork child PPID, exec PID equality, per-thread task count and subreaper adoption. Use read-only \`/proc\` and \`ps\` snapshots, then state what remains a hypothesis. Never commit unredacted \`/proc/<pid>/environ\` or proprietary JVM thread dumps.
