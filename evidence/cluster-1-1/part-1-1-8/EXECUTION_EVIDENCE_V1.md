# Part 1.1.8 — FD ownership, inheritance and resource identity evidence

**2026-12-04 pre-CI checkpoint; no executed outcomes claimed until the new GitHub Actions run is checked.**

## Scope and implementation decision

**Strategy C — isolated first-principles Linux lab.** PetClinic already inherits Java/Spring networking and contains course-stabilized `scripts/managed_process.py` and `scripts/run_all.sh`. Those files track owned JVM process identities, launch bounded services, and should not be rewritten for a kernel FD-table lesson. Source-inspection of this fork is not a measurement of its JVM descriptors. We preserve the fork's `main` SHA `2135a56aae986e292dd91761ff4a2ad549447354`; no PetClinic PR is required.

## Planned reproducible scenarios

- **A — dup/open:** two FDs to a single open-file description share file offset; a separately opened FD for the same inode has an independent offset; closing one alias preserves the other.
- **B — fork:** a distinct child's FD table inherits an entry referencing the parent's shared open-file description. Read in the child advances the parent's next read.
- **C — exec:** test an FD with FD_CLOEXEC set (not inherited into exec'd process), then explicitly clear it and observe permitted inheritance.
- **D — pipe:** pipe endpoints and an aliased reader share a pipe kernel object; closing one reader alias does not destroy it; EOF follows closing last writer after draining bytes.
- **E — socket:** a listener, its accepted socket and client are separate socket FD targets; repeated byte operations on one accepted socket do not create a new descriptor.
- **F — procfs and optional lsof:** scoped `/proc/<owned PID>/fd` and `fdinfo` target/offset/flags/inode; `lsof -nP -a -p PID -d FD` when available (otherwise explicitly blocked).
- **G — cleanup:** remove only the owned temporary directory and close all created FDs, sockets and pipes.

## Execution and evidence maturity

| Observation | State |
| --- | --- |
| Linux `/proc` FD/fdinfo on disposable process | Planned; actual CI outcomes to be appended |
| `dup`/fork offset sharing and close lifetime | Planned; actual CI outcomes to be appended |
| exec CLOEXEC vs explicit inheritance | Planned; actual CI outcomes to be appended |
| pipe and socket inode mapping | Planned; actual CI outcomes to be appended |
| Optional `lsof` observation | Environmental; may be BLOCKED without tool |
| Production PetClinic JVM FD evidence | **NOT EXECUTED** |
| EMFILE/ENFILE and limits | **DEFERRED to Part 1.1.9** |
| Detailed TCP/socket state | **DEFERRED to Cluster 1.3 and Part 1.1.10** |

Run `bash labs/1.1.8/run-local.sh` in an ordinary unprivileged Linux shell with procfs and Python 3. It uses only its own process, forked child, loopback socket and temporary files; does not invoke root, signal external PIDs, touch Java services or exhaust FD capacity. The six Python unittest assertions are an actual bounded verification gate only when CI succeeds.

**Interpretation:** The same numeric FD can appear in two processes without being a global ID. The same inode for independently opened file descriptions does not itself establish shared file offsets. `fdinfo pos` is a sampling observation; duplicated file descriptors share OFD offset, but pipes/sockets do not expose useful seek positions.

## Rebuilding decision (V3.1)

Do **not** remove PetClinic's Java networking, existing inherited Docker networking, launcher or process safety code to demonstrate OS descriptors. There is no course-owned infrastructure configuration to rebuild at this scope; independent file-descriptor mechanics belong in a disposable lab. This preserves the existing verified PetClinic baseline and makes rollback unnecessary for PetClinic. Future Parts 1.1.9 and 1.1.10 can evaluate real service limits and socket ownership with safe measurements without rewriting domain services.

## Verified execution checkpoint — 2026-12-04

**Source:** [Academy PR #14](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/14) successfully squash-merged as `aae1b16f24ed3d9472deae3ce558b48e4f542960`.

**Feature-branch commit actually tested:** `32d46be1b96ff275f164caf52a854109aa04a781`; [GitHub Actions run 47281626734](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/47281626734) **SUCCESS**. Runner reported Linux `7.0.0-1020-azure` and Python `3.14.4`.

**Commands:** `npm ci --no-audit --no-fund`, `npm run build`, `npm run lint`, `npm test`, existing bounded Linux and Java labs, `bash labs/1.1.8/run-local.sh`, `npm run test:e2e`.

**Measured outcomes from the exact CI log:**

| Scenario | Actual captured observation |
| --- | --- |
| `dup` and independent `open` | Shared offset after two 2-byte reads = **4**; alias offset after original closed/read = **6**; separate open offset = **2**; alias FD 4 and independent FD 5 in this run |
| `fork` | Parent PID **3133**, child PID **3134**, inherited FD number **3**; child reads `AB` and parent next reads `CD`, parent offset **4** |
| `exec` | `cloexec_closed=true`, explicitly inherited FD confirmed open; target `pipe:[20163]` |
| Pipe | Both ends referenced `pipe:[20168]`; read alias survived original close; **EOF** after last writer closed and data drained |
| Loopback sockets | Distinct `socket:[20169]`, `socket:[20170]`, `socket:[20171]` targets for listener/client/accepted; **two** byte operations through same accepted FD |
| `/proc/PID/fdinfo` and `lsof` | Owned FD 3 reported offset **0**, octal flags **02100000**, mount ID **28**, inode **8295180**; PID-scoped `lsof_status=observed` |
| Cleanup | `owned_tempdir_removed=true` |

**Automated quality gates:** **33/33 Vitest tests in 11 files**, **6/6 new Python FD ownership tests**, **23/23 desktop Chromium tests** including the new lesson's graph, inheritance and pipe/socket interactions, and existing Linux lab regressions all passed.

**Evidence interpretation:** This verifies precise mechanisms in **disposable Linux lab processes**, not an inventory of PetClinic's Java file descriptors. `lsof` happened to be available on this runner; it is still an optional capability in other environments. The example PID/FD/inode values above belong only to that immutable run and must not be repeated as predicted universal values.

**Not measured:** PetClinic Gateway or Eureka actual FD mapping, JVM open-file-description sharing, FD exhaustion/EMFILE/ENFILE, system-wide file table pressure, Kubernetes container networking and detailed TCP state. Part 1.1.5's optional namespace probe and Part 1.1.6's user-systemd runtime remain historically blocked.

**Post-merge evidence control:** This record and the progress/provenance freeze are later documentation commits; distinguish the above fully successful feature-head CI from any subsequent `main` CI run. No prior experiment record has been retroactively promoted.
