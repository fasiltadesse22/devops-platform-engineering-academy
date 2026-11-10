# 1.1.1 — Isolated Linux execution evidence V1

**Date:** 2026-11-10. **Status:** Runtime-verified for standalone C lab only.  
**System:** Debian GNU/Linux 13, Linux kernel 6.18.57 x86_64, Bash 5.2.37, GCC 14.2.0-19, OpenJDK 21.0.12.1. Execution inside an ephemeral container using UID 0 *inside that sandbox*, not on a production host. PID 1 in container was supervisord. Hardware/privilege restrictions differ from a typical local Linux VM.  
**Application source:** PetClinic at `e8b747ab522721076cacb5cf688eb8a54ba8c5c9` was inspected, not built or run; no PetClinic changes.  
**Source:** `labs/1.1.1/launcher.c` and `labs/1.1.1/target.c`; `run-local.sh` is a portable, cleanup-aware re-run helper.  
**Additional independent reproduction:** [GitHub Actions run 42820430944](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42820430944) compiled and executed the committed standalone lab in an Ubuntu Linux runner; this verifies the checked-in lab script, not PetClinic readiness. See workflow step `Reproduce bounded Linux exec lab`. The specific PID and binary hashes above belong to the original Debian sandbox and are not claimed to match the runner.
**Unverified:** `strace` unavailable, no kernel syscall trace, no systemd lab, no running PetClinic, no HTTP health check.

## Executable metadata and shell lookup — actual

```text
uname -r → 6.18.57
file target → ELF 64-bit LSB pie executable, x86-64, dynamically linked,
              interpreter /lib64/ld-linux-x86-64.so.2
readelf -h target → Class: ELF64; Type: DYN (PIE); Machine: AMD x86-64;
                    Entry point: 0x10b0
readelf -l target → [Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]
type cd → cd is a shell builtin
type echo → echo is a shell builtin
type -a echo → echo builtin; /usr/bin/echo; /bin/echo
command -v /usr/bin/echo → /usr/bin/echo
readlink -f $(command -v java) → /usr/lib/jvm/java-21-openjdk-amd64/bin/java
file Java executable → ELF 64-bit LSB pie executable, x86-64, dynamically linked
```

**Interpretation:** command lookup belongs to user-space shell, and the native Java launcher is also an ELF. Neither proves PetClinic startup.

## Executable replacement — actual

The launcher prints its PID, flushes and calls `execve` on the target; target prints PID and selected deliberately fake environment key. The shell observed:

```text
shell: launched PID=473
    473     447 S    target          ./target hello-from-exec
/tmp/devops-lesson111/target
Name: target
Pid: 473
PPid: 447
Uid: 0 0 0 0
Gid: 0 0 0 0
Threads: 1
shell: final exit=7
launcher: pid=473, execve target=./target
target: pid=473 ppid=447 argc=2 argv1=hello-from-exec
target: exe=/tmp/devops-lesson111/target
target: DEMO_TOKEN=lab-only-value
```

**Inference supported by this controlled lab:** same PID before/after exec; original launcher did not resume after successful exec; shell waited for target exit code 7. Sample PID values and addresses vary per run and are not stable fingerprints. Command line and `comm` may be modified by a process; provenance is stronger than one `ps` snapshot.

## Failure classification — actual

```text
./launcher ./no-exec  # chmod 0644 on toy target
launcher: execve failed errno=13 (Permission denied)

./launcher ./missing-bin
launcher: execve failed errno=2 (No such file or directory)

./launcher ./invalid-elf  # chmod 0755, arbitrary text without shebang
launcher: execve failed errno=8 (Exec format error)
```

**Interpretation:** `EACCES`, `ENOENT`, `ENOEXEC` returned to the *C caller* as syscall errors. The same errno can have additional causes elsewhere (e.g., missing dynamic interpreter for `ENOENT`). Do not mutate installed Java binaries to recreate failures.

## Binary hashes — actual, environment-dependent

```text
target:   35b896153b9fe5aa15f47af327238cf7ee75415892f12834f2992c6b91e42a4d
launcher: 6b0d701758c2ddf0db4b8fbe7d07b0b62ee5b9b3db3d83c58798f88c06961dde
```

These identify GCC products in that ephemeral environment. They are *not* PetClinic deployment/image digests.

## Unexecuted verification plan

With an owned Linux VM and tracing permission, `strace -f -tt -o trace.log -e trace=execve,execveat,openat,write ./launcher ./target` can show exec-related syscalls. We have **no actual strace log**. Trace attachment may be blocked by ptrace policy or capabilities and may expose arguments or environment; redact before publishing.

To verify PetClinic in future: pin its separate Config Server repository, obtain Java/Maven versions, build reproducibly, launch dependency services and gateway, record actual PID and executable, and probe health/requests. Those tasks are **not executed in 1.1.1**.

## Isolation and cleanup

The experiment used only a disposable directory under `/tmp/devops-lesson111`; the target slept four seconds, exited, and shell waited. No external APIs or cloud resources were accessed. Follow-on learners should run the checked-in bounded helper under an owned user account and verify cleanup. Commands and evidence are not generalized into production guarantees.
