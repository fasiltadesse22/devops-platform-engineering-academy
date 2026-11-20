# Part 1.1.5 — Child lifecycle, PID 1, zombie/orphan and reaping evidence V1

**Evidence status:** verified Linux C experiments **A–F/H**, optional PID namespace experiment **G BLOCKED** by runner permissions. **Not a PetClinic runtime test.** This is the actual GitHub Actions execution of the repository-committed lab, not simulated data.

## 1. Immutable execution provenance and safety

- **GitHub Actions run:** [44726126470](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44726126470), head commit `eee372051ccc1b99a4d96fd89b7c7c524bb5c14b`. Full existing academy build/lint/curriculum/previous Linux labs/desktop browser gate passed on that early **laboratory-only** branch.
- **Captured UTC:** `2026-11-20T11:16:45Z`.
- **System:** runner-reported `Linux 7.0.0-1020-azure x86_64 GNU/Linux`; C compiler `cc (Ubuntu 15.2.0-16ubuntu1) 15.2.0`; UID `1001`; read-only `/proc/1/comm` returned `systemd`.
- **Source:** [`labs/1.1.5/lifecycle_lab.c`](../../../labs/1.1.5/lifecycle_lab.c), [`run-local.sh`](../../../labs/1.1.5/run-local.sh), [`namespace-probe.sh`](../../../labs/1.1.5/namespace-probe.sh).
- **Reproducible command:** `bash labs/1.1.5/run-local.sh`. The runner compiles with `cc -std=c11 -Wall -Wextra -Werror -O0 -pthread` to an owned `mktemp` directory, runs bounded small process modes with individual `timeout 8`, performs a separate optional `unshare` probe under `timeout 6`, and removes temporary files.
- **No host PID1 mutation:** `/proc/1/comm` was read-only; no host PID1 signals, cgroup/global tuning, process storms, privileged mounts, cloud services, destructive filesystem operations or production child processes were used.
- **PetClinic:** independent fork `fasiltadesse22/spring-petclinic-microservices` at `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`, **source-inspected only**, not built or started in this lesson. No JVM child population, container PID namespace or shutdown hook was measured.
- **Reproducibility boundary:** PIDs, subreaper adopter identities, scheduling timings, SIGCHLD delivery count and whether unshare is allowed depend on environment. The behavior to reproduce is the causal relationship and status assertions, not these exact PID numbers.

## 2. Lab A — Normal child exit and parent wait

**Prediction:** a child exits with status 7; its parent collects status via `waitpid` and no waitable entry remains.

**Setup:** owned single child created using `fork()`; child prints PID/PPID then calls `_exit(7)`. Parent waits, checks `WIFEXITED`/`WEXITSTATUS` and procfs presence.

**Actual output:**

~~~text
A-child PID=2829 PPID=2828
A-waitpid child=2829 observed=2829 WIFEXITED=1 WEXITSTATUS=7
A-after-reap proc_present=0
~~~ 

**Interpretation:** exit and parent observation are separate events. Exit status 7 was preserved until the parent collected it. **Negative case:** the parent could have waited too late and briefly observed Z, or a different signal disposition could cause automatic reaping. **Verification:** exact owned PID matched, `WIFEXITED=1` and status 7, no procfs entry after wait. **Engineering implication:** a supervisor should record exact child identity and outcome rather than assuming disappearance means successful work.

## 3. Lab B — Temporary zombie survives SIGKILL attempt, disappears on reaping

**Prediction:** a terminated child in Z cannot be made to execute by SIGKILL and remains waitable until the parent waits.

**Setup:** one child exits `_exit(23)`; parent polls its owned child's `/proc/<pid>/status` for Z within an explicit timeout; attempts SIGKILL only on the exited owned child; observes state again and then calls `waitpid`.

**Actual output:**

~~~text
B-before-wait PID=2832 PPID=2831 State= Z (zombie)
B-kill-zombie attempted=0 state_after= Z (zombie)
B-reaped child=2832 observed=2832 WIFEXITED=1 WEXITSTATUS=23
B-after-wait proc_present=0
~~~ 

**Interpretation:** `kill()` returned zero in **this** run, but the already-exited child's state remained Z; `waitpid` was the action that consumed its termination record. **Alternative:** return values and races can differ if the child has already been reaped or the PID changed; the safe conclusion comes from the controlled state transition, not from universalizing `kill` return semantics. **Verification:** Z observed before and after signal attempt, wait outcome 23, then procfs entry absent. **Safety:** one owned transient zombie, never an unbounded accumulation.

## 4. Lab C — Living orphan adopted by designated subreaper

**Prediction:** after the intermediate parent exits, its still-live child is reparented to the nearest living eligible ancestor subreaper and can continue waiting.

**Setup:** test controller establishes `PR_SET_CHILD_SUBREAPER`; intermediate parent creates a grandchild, publishes actual grandchild PID through a pipe and exits 17; grandchild waits on an owned control pipe; controller waits for intermediate then observes PPID and state before releasing the grandchild; controller collects exit 19.

**Actual output:**

~~~text
C-intermediate PID=2835 grandchild=2836
C-grandchild PID=2836 original_PPId=2835
reap-intermediate child=2835 observed=2835 WIFEXITED=1 WEXITSTATUS=17
C-orphan observed_PID=2836 adopted_PPId=2834 subreaper_PID=2834 State= S (sleeping)
C-grandchild after_parent_exit_PPId=2834 read=1
reap-adopted child=2836 observed=2836 WIFEXITED=1 WEXITSTATUS=19
~~~ 

**Interpretation:** the living grandchild moved from PPID 2835 to PPID 2834 and remained **S (alive, waiting)**, not Z. **Negative case:** without this ancestor subreaper, adoption might target a different subreaper or namespace init; the observed ID 2834 must not be generalized as host PID 1. **Verification:** original vs adopted PPID, live S state, pipe-release receipt, final status 19. **Rollback:** every grandchild was collected by its controlled adopter.

## 5. Lab D — Explicit subreaper adoption and final reaping

**Prediction:** a process marked as a child subreaper can become the eligible parent of an orphaned descendant and subsequently collect its status.

**Actual output:**

~~~text
D-subreaper-intermediate PID=2839 grandchild=2840
D-subreaper-grandchild PID=2840 original_PPId=2839
reap-intermediate child=2839 observed=2839 WIFEXITED=1 WEXITSTATUS=17
D-subreaper-orphan observed_PID=2840 adopted_PPId=2838 subreaper_PID=2838 State= S (sleeping)
D-subreaper-grandchild after_parent_exit_PPId=2838 read=1
reap-adopted child=2840 observed=2840 WIFEXITED=1 WEXITSTATUS=19
~~~ 

**Interpretation:** the adopter was PID 2838 (the test controller), *not* namespace PID 1; the grandchild was a living orphan, then exited and was successfully waited on by the adopter. **Competing explanation excluded by controlled setup:** an arbitrary unrelated process cannot simply wait on this child. **Verification:** `PR_SET_CHILD_SUBREAPER`, `PR_GET_CHILD_SUBREAPER`, new PPID and final wait assertions. **Limit:** Lab C and D use the same controlled subreaper hierarchy, interpreted from different questions; they are two runs, not independent demonstrations of host init behavior.

## 6. Lab E — SIGCHLD notifications may be fewer than child exits

**Prediction:** coalesced standard SIGCHLD signals should not be treated as a one-to-one child completion ledger.

**Setup:** three children wait on a pipe, then exit 40, 41, 42 after release; parent has minimal SIGCHLD handler counting notifications; parent drains `waitpid(-1, WNOHANG)` and verifies each actual exit and final ECHILD.

**Actual output:**

~~~text
E-SIGCHLD delivered_notifications=2 child_exits=3 reaped=3
verified_codes=111 final_wait=-1 errno=10
~~~ 

**Interpretation:** exactly three child exits were collected despite observing **two signal handler notifications**. Linux `errno=10` is `ECHILD` in this runner. **Negative case:** under a different scheduling interleaving, three or fewer notifications may appear; neither count changes the need to drain all waitable children. **Verification:** three distinct exit codes matched, three reaps, final ECHILD. **Engineering consequence:** never reap exactly one child per SIGCHLD and assume the count matches completions.

## 7. Lab F — waitid(WNOWAIT) leaves a retained child

**Prediction:** peeking at exit 33 with `waitid(P_PID,...,WNOWAIT)` does not consume waitable status; final waitpid reaps it.

**Actual output:**

~~~text
F-WNOWAIT child=2848 si_pid=2848 si_status=33 observed_state= Z (zombie)
F-reap child=2848 observed=2848 WIFEXITED=1 WEXITSTATUS=33
F-second-wait=-1 errno=10
~~~ 

**Interpretation:** status 33 was observed once without reaping; `Z` still existed after the peek. Final waitpid collected status, then ECHILD confirmed no eligible matching child remained. **Negative case:** a call without WNOWAIT consumes status when applicable; do not equate both calls. **Verification:** waitid success, same PID/status, procfs Z before final wait, then ECHILD.

## 8. Lab G — Optional PID namespace probe BLOCKED

**Required honesty:** user and PID namespace creation did not succeed on the GitHub runner. No namespace-local PID1 process or actual namespace teardown was observed.

**Actual output:**

~~~text
G-BLOCKED: user/PID namespace unavailable or denied (exit=1)
unshare: write failed /proc/self/uid_map: Operation not permitted
~~~ 

**Interpretation:** runner permission policy prevented UID mapping needed for this unprivileged namespace setup. This is **not** evidence that Linux lacks PID namespaces or that namespace PID1 behaves one way or another. The lesson uses documented `pid_namespaces(7)` semantics and a clearly illustrative model instead. **Verification status:** blocked in this execution environment. **Safety:** no privileged workaround or host PID1 manipulation attempted. **Potential future verification:** an owned disposable VM or permitted namespace context only, with separate provenance and cleanup.

## 9. Lab H — Zombie child population versus parent native threads

**Prediction:** three unreaped exited children and three additional pthreads represent different kinds of task/process growth; joining threads does not reap child processes.

**Actual output:**

~~~text
H-parent=2850 unreaped_children=3 all_Z=1 parent_native_threads=4
H-child PID=2851 PPID=2850 State= Z (zombie)
H-child PID=2852 PPID=2850 State= Z (zombie)
H-child PID=2853 PPID=2850 State= Z (zombie)
H-reap child=2851 observed=2851 WIFEXITED=1 WEXITSTATUS=50
H-reap child=2852 observed=2852 WIFEXITED=1 WEXITSTATUS=51
H-reap child=2853 observed=2853 WIFEXITED=1 WEXITSTATUS=52
H-postcleanup parent_native_threads=1
~~~ 

**Interpretation:** the parent had **four native threads** including its leader while also owning three independently exited child process PIDs. Three separate wait statuses had to be consumed by waitpid; pthreads were joined separately. **Negative case:** a task-count dashboard might combine these categories; source-specific procfs and PPID values discriminate them. **Verification:** three Z states and three correct exit codes, then one remaining parent thread; no sustained descendants.

## 10. Cross-lab verification and scope restrictions

| Contract | Actual result | Boundary |
|---|---|---|
| No unbounded process creation | Maximum three controlled siblings or one descendant hierarchy | CI runner, not arbitrary production |
| Child statuses preserved then collected | A, B, C/D, E, F, H passed exact wait checks | Does not establish PetClinic behavior |
| Zombie is exited, not sleeping | B and H observed `Z` with actual exit status | Not proof of a production leak |
| Live orphan not zombie | C/D observed `S` after new PPID | Only controlled ancestor subreaper case |
| SIGCHLD may coalesce | E observed 2 notifications for 3 exits | Count is run-specific |
| WNOWAIT does not reap | F observed `Z` after peek, ECHILD after final wait | Kernel-dependent interface |
| PID namespace behavior | **BLOCKED** with explicit `Operation not permitted` | Conceptual source-documented only |
| Prior four lessons preserved | [Full V0.9 run 44727848050](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44727848050) passed build, lint, 24 unit tests, all five Linux lab steps and 19 desktop Chromium checks | Does not establish independent human mastery or PetClinic runtime |

**No invented work:** the interactive models should use pedagogical numbers and label them as such. Only the lines transcribed here from the CI run can be cited as the above observed IDs and statuses. The source-inspected PetClinic Dockerfile is not live container PID1 evidence.

## 11. Review references

- [GitHub Actions evidence-producing run](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44726126470).
- [Child lifecycle C source](../../../labs/1.1.5/lifecycle_lab.c).
- [Bounded runner](../../../labs/1.1.5/run-local.sh).
- [Optional namespace probe](../../../labs/1.1.5/namespace-probe.sh).
- [Full Part 1.1.5 manuscript](../../../docs/lessons/cluster-1-1/PART_1_1_5_PID1_ZOMBIES_ORPHANS_V1.md).
- [Linux waitpid / waitid](https://man7.org/linux/man-pages/man2/waitpid.2.html).
- [Linux PR_SET_CHILD_SUBREAPER](https://man7.org/linux/man-pages/man2/PR_SET_CHILD_SUBREAPER.2const.html).
- [Linux PID namespaces](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html).

**Project decision:** the two repositories remain independent; no PetClinic code change or runtime evidence was needed for these kernel lifecycle primitives. A genuine gateway child-leak finding would require a separate controlled runtime case with source pinning, process identity/namespace mapping, trace evidence and a reversible fix.
