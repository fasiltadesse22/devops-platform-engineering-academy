# Part 1.1.1 — From Shell Command to Executing Linux Workload

> **Lesson V1 · Academy V0.3 · Phase 1 / Cluster 1.1 / Chapter C01.** The complete lesson is authored and available. A bounded standalone Linux lab was executed and recorded; the PetClinic gateway was **not** built or run. Independent learner mastery is not established by publication. Scope: [Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md), Part 1.1.1.

## 1. Start with a production failure, not a command

A deployment says “Gateway did not become ready.” Three colleagues offer three diagnoses: “Linux failed to launch Java,” “the Java executable started but could not open its JAR,” and “Spring Boot failed while contacting Config Server.”

These explanations cannot be treated as interchangeable. They describe failures **before**, **during**, and **after** different execution boundaries. Correct diagnosis requires proof about which component owned each step and whether that step ran.

**Guiding question:** What happens when a Linux shell or service manager starts a program, how does the CPU cross from user mode to kernel mode, what does the kernel replace when it executes a new program image, and how can we tell where a failure occurred?

```text
USER SPACE                           KERNEL                        USER SPACE
terminal -> shell parsing  ->  execve() syscall entry  ->  ELF interpreter / C runtime
                |                permission checks                |
                |               ELF and stack mappings           v
                |                task identity retained        java launcher / JVM
                |                                           (reads -jar, runs main)
                |                                                     |
                |                                                     v
                |                                            Spring Boot initialization
                |                                                     |
                |                                                     v
                +--------------------------------------- HTTP listener / readiness
```

**Important:** This is one representative external command path. A shell might create a child first using `fork` or a `posix_spawn` implementation; a shell's `exec` builtin instead replaces the shell; builtins may never exec a program; a static executable need not use a dynamic linker. The arrows describe conceptual ownership, not a universal trace of every machine instruction.

**Exit criteria of this part:** explain the causal boundaries without a prompt, reproduce a safe launch experiment, distinguish three syscall errors from application failures, identify evidence that would falsify a claim, and correctly explain what this tells us—and does not tell us—about PetClinic.

## 2. A command is not a program; a program is not a service

- A **command** is an instruction interpreted by a caller. For a shell, the command string is subject to quoting, parameter expansion, command substitution, redirects, pipes, shell functions, builtins, aliases, and path lookup.
- A **program** is stored executable content: an ELF image, an interpreted script, or another format accepted by a loader/interpreter.
- A **process** is kernel-managed execution context with identity, memory mappings, credentials, task state and owned/open resources.
- A **service** is an operational role—such as PetClinic API Gateway—whose process instance can change after a restart.
- A **workload** groups execution with deployment/configuration/resource expectations.

The consequences matter. The presence of `java` in PATH says something about *shell lookup*. A process listed by `ps` says it existed *at sample time*. Neither proves the API Gateway can handle a request.

| Observation | Strongest justified conclusion | What it cannot prove |
|---|---|---|
| `type java` resolves to a file | Shell can find a candidate for the command name | The file is executable/loadable or the JVM initializes |
| `file java` identifies ELF | Executable format metadata is present | The interpreter and shared libraries are available |
| `execve` succeeds | A process image was installed and control transferred | Java main or Spring Boot completed |
| `ps` reports a Java PID | Kernel exposed a task during the snapshot | The right JAR is running or ready |
| `curl` works against gateway | One observed request/route succeeded | All backend routes, health guarantees or resilience properties |

**Misconception:** “Starting the service” is one indivisible operation. **Correction:** command resolution, executable-image loading, runtime bootstrap, framework initialization, and readiness are causally separate. Each can fail independently.

## 3. Shell interpretation and executable discovery

Consider `java -jar app.jar` in Bash. First the shell parses a command: its arguments are not passed as raw source text to the kernel. The shell expands variables, resolves redirections and selects a builtin/function/external executable. For an external executable named without a slash, it commonly searches configured PATH entries (with hashed lookup and other shell-specific rules).

`execve(path, argv, envp)` itself **does not search PATH**. The argument `path` already designates a pathname. Library helpers such as `execvp` or `posix_spawnp` perform command lookup in user space. When the user specifies `/usr/bin/java`, name lookup is typically bypassed.

A builtin such as `cd` needs to change the current *shell* working directory; spawning a separate process to run it would not change the parent shell's directory. Bash `echo` may be both a builtin and an external ELF; `type -a` reveals alternatives, not syscalls.

### Observation from the bounded lab

```bash
type cd
type echo
type -a echo
command -v /usr/bin/echo
```

```text
cd is a shell builtin
echo is a shell builtin
echo is a shell builtin
echo is /usr/bin/echo
echo is /bin/echo
/usr/bin/echo
```

That is an **actual Bash result** in the isolated Linux environment, not an output guaranteed on every distro/shell. `command not found` usually concerns shell lookup before executing a target program. The kernel's `ENOENT` can happen for several other reasons, including a missing interpreter even when the target file exists.

**Prediction exercise:** If `echo hi` prints correctly, have you proved a new external process was created? No. First determine which implementation the shell selected.

## 4. The syscall boundary: where user mode ends and kernel work begins

A program running in user mode cannot directly reprogram protected kernel task tables, assign arbitrary access rights or map executable files into another process without kernel mediation. It requests operations through a system-call interface. Common C library wrappers accept normal function arguments and arrange the architecture-specific system call instruction and calling convention. The kernel validates caller context, pointers, access policy and request semantics before performing an operation.

On x86-64, a syscall instruction transfers control to a defined kernel entry mechanism with a privilege change. Return paths restore user-mode execution for normal returning calls. Other architectures use different entry instructions and ABI conventions: the general **boundary** matters more than memorizing one architecture's register table.

```text
User-space C library wrapper
   execve("./target", argv, envp)
            |
            v
 CPU syscall entry / kernel dispatcher
            |
       validate pathname / permissions / format
            |
       replace image; prepare user return context
            |
            v
  first instruction of new user-space image
    (successful exec has no return to old code)
```

A failed `execve` normally returns -1 to its calling C wrapper and provides `errno` (e.g., `EACCES`, `ENOENT`, `ENOEXEC`). Successful `execve` **does not return** into the previous executable image. An uncommon failure occurring after the old image has been torn down may be fatal rather than returning normally; therefore, avoid simplistic statements that *every* exec failure is safely recoverable.

**A Java method invocation is not inherently a syscall.** `System.out.println` is Java code that may lead the runtime to native I/O and kernel writes. Distinguish the Java API layer, native JVM, C library wrapper, and kernel interface.

### What the kernel owns here

- Resolve the specified pathname through filesystem/mount context and enforce executable access checks.
- Identify supported binary format or script interpreter.
- Build/replace memory mappings for the new image and its executable interpreter.
- Construct initial argument/environment and auxiliary information for user-space startup.
- Apply execution credential and security policy rules.
- Transfer execution into user mode in the new image.

It **does not** create Java objects, parse Spring configuration, run the Maven build, resolve Eureka service addresses, or decide whether a Spring Actuator endpoint is ready.

## 5. Process creation versus executable replacement

`fork()` creates another execution context, normally a child process with a new PID and initially related resources/mappings. Linux `clone()`/`clone3()` offer lower-level control over which resources are shared; detailed task, PID/TID and parent semantics belong to Part 1.1.2. `posix_spawn()` is a higher-level user-space API for launching programs and may use implementation-specific fork/clone/vfork-style mechanisms. Do not assert its internal implementation without measurement.

`execve()` serves a **different purpose**: it *replaces* the currently executing program image. It normally **preserves the PID** while replacing old user-space code, address-space mappings and runtime state.

```text
Typical shell external command:
 Bash PID=100 ──fork/clone/spawn──> child PID=200
                                        |
                                        └── execve("/usr/bin/java", ...)
                                                still PID=200

Shell explicit replacement:
 Bash PID=100 ──execve("/usr/bin/java", ...)──> JVM launcher PID=100
```

A shell can optimize commands, so “fork followed by exec” is not universal.

**What remains after exec?** In the ordinary case, PID, cwd, umask, many resource limits and open descriptors survive. Open descriptors explicitly marked `FD_CLOEXEC` close across exec. Execution of setuid/setgid or capability-bearing binaries, `no_new_privs`, mount flags and security policy can affect credentials; caught signal handlers and several process attributes are reset. Memory mappings, stack, user-space globals and instruction pointer are replaced.

**Operational consequence:** a wrapper script that ends with `exec java ...` can preserve the wrapper's PID while discarding its own shell program image. A wrapper that launches `java ... &` and remains alive creates a different monitoring and signal-forwarding arrangement. Avoid an absolute recommendation without knowing supervision requirements.

### Why the same PID is surprising

Many engineers equate PID with “which program is running.” A PID identifies a kernel process instance, not immutable executable contents. Once a process execs a new image, `/proc/<pid>/exe` and `comm` may refer to the new program. One PID before/after exec is **normal**. PID reuse after final exit is another separate risk, treated in Part 1.1.2.

## 6. ELF loading: format, program headers and dynamic linker

ELF (“Executable and Linkable Format”) is the prevalent native Linux executable format. Its header encodes architecture/class, byte order, type and entry information. **Program headers**, not arbitrary source-code labels, tell the loader which portions (`PT_LOAD` segments) are mapped with execute/read/write permissions. `PT_INTERP` can designate a user-space ELF interpreter, commonly the native dynamic linker `/lib64/ld-linux-x86-64.so.2` on glibc x86-64 Linux.

### Example from actual compilation

```text
file target → ELF 64-bit LSB pie executable, x86-64, dynamically linked
readelf -h target → Class: ELF64; Type: DYN; Machine: x86-64
                    Entry point: 0x10b0
readelf -l target → [Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]
```

**Why Type DYN?** Position-independent executables (PIE) are commonly encoded with ELF type ET_DYN to support address randomization. It does not automatically mean “not an executable.” The entry address in ELF metadata is not necessarily the same as a fixed runtime virtual address under ASLR.

### Kernel and loader sequence

```text
execve(path, argv, envp)
 ├─ kernel: checks file type, access and executable headers
 ├─ kernel: replaces relevant old address-space mappings
 ├─ kernel: maps ELF PT_LOAD segments
 ├─ kernel: resolves/maps PT_INTERP executable (if present)
 ├─ kernel: constructs user-space initial stack, auxv, argv and envp
 └─ first user instruction at ELF interpreter / image entry
       └─ dynamic linker: maps shared objects, relocations, startup
             └─ language/C runtime → main() or launcher entry
```

Exact implementation and ordering can vary by kernel, toolchain, dynamic linker, static/dynamic binary and security hardening. A **static executable** omits the usual dynamic interpreter requirement, but still depends on kernel ABI and other runtime facilities. A **shebang script** (`#!/usr/bin/env bash`) directs the kernel toward an interpreter: this is not equivalent to interpreting the script as native machine code.

**Production trap:** the requested ELF may exist while its `PT_INTERP` loader pathname does not. `execve` can then return `ENOENT`. Check `readelf -l` and loader existence instead of concluding that the JAR or ELF itself is missing.

## 7. Initial address space: from bytes to executing instructions

A new process image gets a virtual address space. It may contain executable text, read-only constants, writable initialized data, zero-filled BSS, dynamic-linker/shared-library mappings, a stack and later heap/mapped allocations. The kernel sets up initial user-space startup state; a dynamic linker and language runtime build additional structures before application logic begins.

```text
SCHEMATIC PROCESS ADDRESS SPACE (not memory-residency measurement)
 ┌────────────────────────────────────┐
 │ stack: argc, argv pointers, envp,  │
 │        auxv, later stack frames    │
 ├────────────────────────────────────┤
 │ mapped shared libraries / loader   │
 ├────────────────────────────────────┤
 │ runtime mappings; heap as created  │
 ├────────────────────────────────────┤
 │ ELF data, BSS and rodata            │
 │ ELF executable segments            │
 └────────────────────────────────────┘
```

**Arguments** and **environment** are supplied as vectors of strings during exec. The caller may choose `argv[0]` independently of pathname; therefore, do not treat it as a trustworthy executable path. `/proc/<pid>/cmdline` describes command-line memory and can be changed by processes. `/proc/<pid>/environ` may expose secrets: never dump it wholesale to a committed log.

This lesson does not equate virtual mappings with physical RAM. RSS, PSS, page faults, reclaim and OOM accounting belong to Parts 1.1.11–1.1.13. The kernel maps memory; it does **not** initialize a Java heap object graph or instantiate Spring beans.

## 8. Execution access, interpreter errors and security boundaries

Every executable invocation crosses multiple access gates. A caller must traverse parent directories, have appropriate executable permissions, pass mount-policy checks (e.g., `noexec`), and satisfy applicable Linux security policies. Executable credentials may be transformed by setuid/setgid/capability rules; a process's permitted/effective credentials matter. More detail is reserved for 1.1.15–1.1.17.

| Symptom or errno | Plausible ownership and cause | Discriminating test |
|---|---|---|
| Shell: command not found | Shell name resolution; no candidate executable | `type`, `command -v`, PATH and quoting |
| `ENOENT` returned from execve | Missing target path component **or** ELF/shebang interpreter | `ls`, `readelf -l`, inspect interpreter pathname |
| `EACCES` returned from execve | Execute/traverse permission, noexec mount or security denial | `stat`, `namei -l`, `findmnt`, identity/policy |
| `ENOEXEC` returned from execve | Unrecognized executable format, malformed image | `file`, `readelf`, shebang |
| `ETXTBSY` (environment-dependent) | Conflicting writable executable state | Investigate writer and deployment strategy |
| `E2BIG` | Executable args/environment exceed enforced bounds | Inspect sizes safely; redact environment |
| Native shared-library error | Dynamic linker started but dependency load failed | Loader diagnostics and library search |
| “Unable to access jarfile” | Java native executable started; JAR opening failed | JAR path, cwd, permissions |
| Spring Boot configuration error | Java and framework startup progressed | Spring logs, configuration provenance |
| PID exists, HTTP endpoint unavailable | Process liveness not application readiness | `ps`, listener, health, dependency probe |

**Never use `chmod 777` or run as root as a blind fix.** That erases security guarantees and can disguise the actual path/mount/identity issue.

## 9. PetClinic API Gateway: a source-grounded execution trace

The authoritative PetClinic fork is pinned to commit [`e8b747ab522721076cacb5cf688eb8a54ba8c5c9`](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9). 

The root [`pom.xml`](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/pom.xml) declares Java 17 and multiple Spring Boot modules. 

The [gateway's `application.yml`](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/spring-petclinic-api-gateway/src/main/resources/application.yml) declares external Config Server imports and Spring Cloud Gateway routes using Eureka load-balanced `lb://` URIs. 

The [README](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/README.md) documents local Maven startup and Docker Compose paths.

**Not executed:** There is no verified built gateway JAR or running PetClinic endpoint from this lesson. The following is a *representative post-build command*, not a successful runtime transcript:

```bash
java -jar spring-petclinic-api-gateway/target/<ACTUAL-BUILT-JAR-NAME>.jar
```

### Layer responsibility mapping

| Layer | Who acts | What success means |
|---|---|---|
| Shell/service manager | command/arguments/cwd/environment and launch arrangement | candidate Java executable chosen |
| Linux kernel | permissions, binary loader, task/address-space replacement | native Java image runs in user mode |
| Dynamic linker/C runtime | native dependencies and bootstrap | Java launcher native entry reached |
| Java launcher/JVM | parse `-jar`, access archive, load Java entry | Java application invocation begins |
| Spring Boot/Cloud | initialize context/config/discovery/routing | dependencies and server components initialize |
| Service readiness | listeners and actual requests | target health/route returns valid response |

The external Config Server repository is a separate dependency whose immutable revision has not yet been pinned for reproducible gateway startup. The optional GenAI service may involve paid external calls and credentials; it is unrelated to this Linux exercise.

**Project-first decision: no PetClinic change is justified.** Creating a Spring controller to demonstrate `execve` would add unrelated business logic and obscure the kernel mechanism. An isolated C example is a more controlled experiment. We preserve the PetClinic commit and use it only as the production engineering context.

## 10. Safe Linux lab environment and boundaries

The executed lab used a disposable container with Debian GNU/Linux 13, kernel **6.18.57**, x86_64, Bash **5.2.37**, GCC **14.2.0**, OpenJDK **21.0.12.1**. The sandbox reported UID 0 **inside that container**, not a normal production account, and PID 1 was supervisord. Those constraints mean the experiment supports *this execution context*; it does not prove ordinary root access, systemd behavior, or real PetClinic deployment. Output and source are retained in [the evidence record](../../../evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md).

**Safety:** use an owned disposable Linux VM/container or dedicated directory. Do not modify installed Java executables, change host-global limits, enumerate secret environment variables, use paid AI APIs, or interfere with services. The compiled target sleeps four seconds and exits; the supplied cleanup-aware script removes only a temporary owned lab directory.

Lab files are stored at `labs/1.1.1/launcher.c`, `target.c`, `run-local.sh` in the academy repository.

## 11. Lab A — Shell builtin versus external command

**Prediction:** `cd` and the default `echo` are recognized as Bash builtins; `/usr/bin/echo` also exists as an external command. This demonstrates a shell decision distinct from syscall-level executable loading.

**Setup:** a normal Bash shell.

```bash
type cd
type -a echo
command -v /usr/bin/echo
```

**Actual observed results:**

```text
cd is a shell builtin
echo is a shell builtin
echo is /usr/bin/echo
echo is /bin/echo
/usr/bin/echo
```

**Interpretation:** correct. A shell running builtin `echo` need not start an external process. **Failure comparison:** a nonexistent unqualified name leads to shell lookup failure, which is not automatically `execve` returning `ENOENT`. **Verification:** compare `type` to the explicit absolute path; do not infer syscall counts from this output alone.

## 12. Lab B — Inspect ELF metadata and the installed Java launcher

**Prediction:** the compiled target ELF is position-independent/dynamically linked with an ELF interpreter. The installed `java` command also resolves to a native ELF.

```bash
file target
readelf -h target | grep -E 'Class:|Type:|Machine:|Entry point address:'
readelf -l target | grep 'Requesting program interpreter'
readlink -f "$(command -v java)"
file "$(readlink -f "$(command -v java)")"
```

**Actual observed (abbreviated without inventing fields):**

```text
target: ELF 64-bit LSB pie executable, x86-64, dynamically linked
Class: ELF64
Type: DYN (Position-Independent Executable file)
Machine: Advanced Micro Devices X86-64
Entry point address: 0x10b0
[Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]
/usr/lib/jvm/java-21-openjdk-amd64/bin/java
.../bin/java: ELF 64-bit LSB pie executable, x86-64, dynamically linked
```

**Interpretation:** PIE/ET_DYN is a valid executable form, and the dynamic linker is not the JVM. **Failure case:** removing the loader would cause system damage; instead reason safely about a missing interpreter pathname and how `ENOENT` can arise. **Verification:** read `PT_INTERP` and inspect that pathname's existence rather than changing the system loader.

## 13. Lab C — Observe actual successful execve image replacement

Two tiny C programs isolate the mechanism. The launcher prints its PID and calls:

```c
char *args[] = {"./target", "hello-from-exec", NULL};
char *envp[] = {"DEMO_TOKEN=lab-only-value", "PATH=/usr/bin:/bin", NULL};
execve("./target", args, envp);
/* Only failure reaches the next line. */
perror("execve");
```

The *actual* checked-in launcher uses its first positional argument as the target path, reports errno explicitly, and passes only the artificial `DEMO_TOKEN`. The target prints PID, PPID, `argv[1]`, `/proc/self/exe` and the fake token, sleeps for inspection and deliberately exits **7**.

### Reproduce safely

```bash
cd labs/1.1.1
bash run-local.sh
```

The helper compiles with `gcc -Wall -Wextra -O0` (via `cc`), starts the launcher in the background, reads process identity and waits safely even when the target returns a nonzero status. It traps cleanup. For a manual reproduction, note that `set -e` may abort upon `wait` returning 7 unless you explicitly capture the code.

**Actual observed sample, ephemeral PID 473:**

```text
shell: launched PID=473
    473     447 S    target  ./target hello-from-exec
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

**Observed → mechanism:** the same PID 473 printed from the launcher before `execve` and from the target afterward. `/proc/473/exe` pointed to `target` at sampling time. The shell saw exit **7** from the target. **What it does not prove:** which syscall instructions the shell itself executed, detailed kernel mapping implementation, or that PetClinic runs. PID and PPID numbers will differ on the next run.

## 14. Lab D — Three real failed execve attempts

The same launcher was run against three isolated paths:

```bash
cp target no-exec
chmod 0644 no-exec
./launcher ./no-exec || true

./launcher ./missing-bin || true

printf 'not an executable format\n' > invalid-elf
chmod 0755 invalid-elf
./launcher ./invalid-elf || true
```

**Actual result from C caller:**

```text
./no-exec   → errno=13 (Permission denied)
./missing-bin → errno=2 (No such file or directory)
./invalid-elf → errno=8 (Exec format error)
```

These distinguish **EACCES**, **ENOENT**, **ENOEXEC** at the `execve` layer. They do not prove that each errno always has exactly one possible cause.

**Challenge:** A shell may try to execute a text file without a valid shebang after the kernel returns `ENOEXEC` and then interpret it as shell input. That fallback belongs to the *caller*, not to `execve`. Our C launcher does not perform that fallback. This is why copying shell behavior into a kernel mental model can be wrong.

## 15. Lab E — strace and /proc: evidence versus expectation

`strace` was **not installed** in the available Linux container. Therefore **no syscall trace exists**, and no trace outcome is claimed. On an owned Linux VM with appropriate tracing permission, the proposed lab is:

```bash
cd labs/1.1.1
gcc -Wall -Wextra -O0 target.c -o target
gcc -Wall -Wextra -O0 launcher.c -o launcher
strace -f -tt -o trace.log -e trace=execve,execveat,openat,write ./launcher ./target
grep -E 'execve|execveat' trace.log
```

**Prediction, not observation:** the trace should include an `execve` for the launcher and a successful `execve("./target", ...)` image transition. Exact details depend on tracer, kernel and architecture. Tracing can be blocked by ptrace restrictions; trace files may expose arguments and environment. Never commit secrets.

Read-only `/proc` observation **was performed**: `/proc/<pid>/exe` revealed the target binary, and `status` exposed Name/Pid/PPid/Uid/Gid/Threads. All such reads are snapshots; a task may exit between commands or a PID may be reused. Production evidence should include start time, namespace context, timestamps and sanitized provenance.

## 16. An investigation ladder: which probe first?

```text
A. Shell cannot resolve "java"?
   → type/command -v; PATH and quoting
B. Requested executable exists, but execve fails?
   → errno, file/readelf, path permissions, mount policy, interpreter path
C. Native Java executable starts, but -jar fails?
   → JAR path/cwd/permissions; Java launcher output
D. Java starts, Spring initialization fails?
   → Spring logs, Config Server revision/availability, discovery
E. Java/Spring run, but gateway does not answer?
   → listener ownership, readiness, exact route/dependency probes
```

Choose evidence at the *lowest failing layer*. Raising JVM heap does not fix a missing native interpreter. Adding Spring retries does not repair `EACCES`. Conversely, reinstalling Java is not a justified response after framework logs show that it already started.

A disciplined incident note reads: “I observed X under environment Y. That supports mechanism A but does not exclude B. Probe Z will distinguish them. I will apply reversible mitigation M if Z matches prediction.” This is more defensible than “I think Linux is broken.”

### The alternatives that matter operationally

**Shell wrapper vs direct exec:** A wrapper can configure environment and logging but may introduce quoting errors and signal-forwarding complexity. Ending a wrapper with `exec java ...` can simplify PID identity. A wrapper remaining as parent may be intentional for supervision; later parts study PID 1 and signals.

**Dynamic vs static native startup:** Dynamic linking allows shared dependencies but creates loader/library requirements. Static linking may simplify one class of dependency but does not eliminate kernel ABI or application configuration.

**Permission escalation vs least privilege:** Broadening execute rights or running as root can hide the symptom while introducing a security defect. Fix the precise failing access check.

**Tracing vs safety:** `strace` and `perf` can add overhead or require permissions. Prefer `file`/`readelf`/`ps` and targeted logs before escalating to invasive probes.

## 17. Active-recall questions and adversarial follow-ups

Answer before consulting the explanations in the React quiz.

1. Bash prints “command not found” when you enter `java -jar x.jar`. Did the kernel necessarily attempt `execve` for Java?
2. Why can a launcher and target print exactly the same PID while executing different code? What changed and what survived?
3. An ELF file exists but `execve` returns `ENOENT`. Propose two distinct explanations and a discriminating command.
4. How does the role of `PT_INTERP` differ from the role of the JVM, and why can an executable show ELF Type `DYN`?
5. Where do `argv`, `envp` and `auxv` enter the execution flow? Why is `argv[0]` not a trustworthy executable path?
6. The Java launcher reports “Unable to access jarfile.” Which kernel-level milestone must already have happened?
7. What can `/proc/<pid>/exe` establish? What can race with the observation, and how does process identity complicate incident attribution?
8. What happens to open descriptors when `execve` succeeds? Include the `FD_CLOEXEC` exception.
9. Why does a script without a shebang behave differently under Bash and a direct C `execve` caller?
10. A teammate proposes changing PetClinic controllers to troubleshoot errno 13 from `execve`. What cheaper and more decisive experiment would you run?
11. PetClinic's Java PID exists but its gateway URL is unavailable. List two layers *after* exec that could be responsible and two probes to separate them.
12. Explain this incident to (a) an incident commander in 45 seconds and (b) a platform engineer in four minutes. Include uncertainty and rollback.

### Answer key and reasoning

1. Not necessarily. Shell name resolution may fail first; check PATH and `command -v`. A wrapper could produce similar text, so establish the source.
2. `execve` replaces the process image without changing PID in ordinary success. Mappings, code, stack and runtime change; cwd, some descriptors and limits may survive subject to exceptions.
3. Missing target path component or missing ELF/shebang interpreter; inspect target file and `readelf -l` interpreter, then verify that path.
4. `PT_INTERP` is the native dynamic linker selected during ELF load; the JVM is a user-space runtime launched afterward. Position-independent executables often use ET_DYN.
5. Kernel constructs initial user-space startup data from caller-provided vectors; `argv[0]` can be chosen by caller and may not match actual executable.
6. The Java native executable was loaded, and Java launcher code ran; failure is now user-space JAR access, not ELF load.
7. The executable target at snapshot time; PID may disappear/reuse, path may be deleted/renamed, and cmdline may differ from executable identity.
8. FDs ordinarily remain unless marked close-on-exec; descriptor numbers refer to kernel resources and inheritance has exceptions.
9. Some shells interpret `ENOEXEC` text as a shell script fallback; raw C `execve` returns error.
10. Check target execute bit, parent-directory traversal, mount `noexec` and security context; reproduce on a disposable owned copy, not the gateway code.
11. JVM `-jar`/startup, Spring Config Server/Eureka initialization, port binding or routing. Use Java/Spring logs, application listener and targeted health/request probes.
12. A strong answer identifies impact, observed evidence, precise layer hypothesis, proposed falsification, reversible mitigation and what remains unverified.

### Senior/Staff mastery rubric

| Dimension | Basic familiarity | Independent high-standard evidence |
|---|---|---|
| Mechanism | Names exec and ELF | Reconstructs kernel/user-mode sequence and handles counterexamples |
| Causality | Recites steps | Separates shell lookup, syscall failure, loader, JVM and Spring |
| Experiment | Copies commands | Predicts output, runs safe lab, records provenance and error evidence |
| Safety | Avoids production commands | Defines isolation, redaction, stop condition and rollback |
| Diagnosis | Names likely fault | Proposes least-invasive discriminating test and admits uncertainty |
| Communication | Says “Java did not start” | Provides audience-specific causal explanation and falsifiable claim |

**Publication of a lesson is not evidence that the learner has achieved independent mastery.** The tool-built React application has separate automated tests from the Linux lab runtime evidence.

## 18. Handoff to Part 1.1.2 without scope drift

Part 1.1.2 — **Process identity, ancestry, fork/exec and thread ownership** — will study PID/PPID, task groups/TIDs, process groups/sessions, ancestry and reparenting, detailed fork/clone inheritance and race-safe process attribution. This lesson established only the prerequisites: the kernel creates/manages tasks, a shell may create a child, and successful `execve` can retain the PID.

Later parts own scheduler states, PID 1, signals, systemd, file descriptor resource accounting, memory pressure, cgroup limits and namespaces. They are referenced here only when they clarify an execution boundary.

**Retain this one reusable model:** shell command resolution → kernel-mediated image installation → native runtime bootstrap → JVM startup → Spring Boot initialization → externally verifiable service readiness.

---

## Source and evidence references

- [Executed standalone Linux experiment](../../../evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md)
- [Exact C lab source](../../../labs/1.1.1/launcher.c), [target source](../../../labs/1.1.1/target.c), [safe runner](../../../labs/1.1.1/run-local.sh)
- [Cluster 1.1 authoritative blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md)
- [PetClinic pinned source](https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9)
- Linux `execve(2)`, `elf(5)`, `proc_pid_exe(5)` manual pages: https://man7.org/linux/man-pages/man2/execve.2.html, https://man7.org/linux/man-pages/man5/elf.5.html, https://man7.org/linux/man-pages/man5/proc_pid_exe.5.html

The manual links are background references; they were not fetched for this run. Runtime claims above are grounded in the isolated commands and captured transcript, not invented output.
