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
