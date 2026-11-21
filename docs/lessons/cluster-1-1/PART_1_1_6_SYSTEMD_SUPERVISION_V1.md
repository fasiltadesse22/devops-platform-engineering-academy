# Part 1.1.6 — systemd supervision, units and restart semantics

**Production DevOps & Platform Engineering Academy · Cluster 1.1 · Chapter C02 · authoritative blueprint V1**

**Status and evidence boundary.** This manuscript teaches the full mechanism and specifies a disposable user-systemd laboratory; evidence of actual execution is recorded separately. The host-systemd runtime test is not implied by a successful offline parser/test. **PetClinic remains unchanged** in this part; historical bounded JVM smoke belongs to its stabilization, not this systemd lab.

**Prerequisites:** Parts 1.1.4 (signal and exit semantics) and 1.1.5 (PID1, ancestry and reaping). **Required source:** [Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md); [reproducible lab](../../../labs/1.1.6/run-local.sh); [experiment evidence](../../../evidence/cluster-1-1/part-1-1-6/EXECUTION_EVIDENCE_V1.md).

**Core mental model:** A service manager can schedule a process, observe its exit and apply policies. It cannot infer real HTTP readiness from the existence of a PID. Preserve the difference between a configuration plan, a React simulation, an offline test and a real systemd manager observation.


## 1. A process can run while its service is unhealthy

An API Gateway reports HTTP 503 while its Java PID remains present. A human shell has started the JVM with `nohup`; no operating-system service policy owns its restart after a host reboot. Another team proposes adding `Restart=always`, while a third argues that a process manager cannot know whether Eureka discovery has converged. All three observations may be compatible. The engineering question is **which boundary owns the desired state**, which evidence distinguishes *unit activation*, *process liveness*, and *application readiness*, and whether repeated restarts make the outage better or worse.

We must recover four separate facts: (1) was a start job accepted, (2) did systemd successfully execute the configured program, (3) is the main process still alive, and (4) can the gateway complete the required transaction? A `systemctl status` screen answers some of these, but never automatically answers the fourth. Even if `ActiveState=active`, downstream requests may fail. Conversely, a process can exit cleanly after an intentional one-shot job.

**Production problem.** Following a reboot, Config Server is not reachable; Eureka starts, the Gateway is up but not yet ready; a crash-loop policy repeatedly kills a JVM during its startup phase. An operator must decide whether the failure is an incorrect unit dependency, a missing working directory, a wrong environment, a genuine application exit, a bad restart rule or an external readiness condition.

## 2. What the preceding lessons prove—and do not

Part 1.1.4 established that SIGTERM delivery, process exit, parent-observed wait status and shell-style exit codes are different observations. Part 1.1.5 established parent/child lifecycle ownership, zombie status, subreapers and namespace PID 1. systemd is **not** the kernel, and an ordinary systemd service should not be understood as a magic PID-1 wrapper around the JVM. On a systemd host, PID 1 acts as manager of system units; a separate user instance may manage `systemctl --user` units. A container may use a different init and may have no running systemd manager at all.

Bring forward the distinction between a **main PID** and every process belonging to the unit's cgroup. The manager can track membership and apply lifecycle policy, but exit code 0 still does not imply work committed and a newly created PID still does not imply HTTP readiness. This lesson adds the supervisor's state machine to the previous task-and-signal model, rather than reteaching kernel exit semantics.

## 3. What systemd actually manages: units, jobs, state and ownership

systemd models configuration as units. A `.service` unit defines process execution and supervision; `.socket`, `.timer`, `.target`, `.mount` and other unit types define related resources or orchestration. `systemctl start foo.service` submits a **job** to an active manager. The manager resolves dependencies and ordering, starts or queues a transition, records unit state, and maintains service-specific process tracking. A start-job success is not synonymous with successful application transaction delivery.

Distinguish **LoadState** (whether configuration is loaded), **ActiveState** (coarse manager state), **SubState** (type-specific detail), **Result** (last recorded service outcome), **ExecMainCode/ExecMainStatus** (main-process exit classification), and **NRestarts** (manager's restart accounting, where available). They are separate fields, not an interchangeable health indicator. A service that exits after completing a task can legitimately be `inactive (dead)`. A continuously running service exiting with status 1 may be `failed`, or could be restarting according to policy.

Unit definitions live in vendor, system and user search paths depending on scope; drop-ins can amend settings. Read the effective unit with `systemctl cat`, not just one guessed file. Use `systemctl show -p FragmentPath -p DropInPaths -p UnitFileState` to locate its assembled configuration.

## 4. The dependency graph has two independent dimensions

`Wants=network-online.target` introduces a **weak requirement**: failure of the wanted unit does not necessarily fail the wanting unit. `Requires=` defines stronger activation/failure relationships but **does not by itself impose order**. `After=` imposes order between jobs **when both jobs are in the transaction**. `Before=` is the inverse ordering edge. Therefore a correct statement is *Requires or Wants determines whether another unit is pulled into the transaction; After determines which job is ordered first*. Do not interpret ordering as proof that an HTTP endpoint or an external service is ready.

If Gateway declares `After=network-online.target`, this does not force a network probe to make Config Server healthy, and its real meaning depends on the platform's network-online provider. `After=petclinic-config.service` may order the start job after Config Server's start condition, but for a `Type=simple` service that condition can occur before the Java process completes initialization. On a system manager, `systemctl list-dependencies --all foo.service`, `systemctl show -p Wants -p Requires -p After`, and the manager's job logs are preferable to inferring a graph from source filenames.

**Failure counterexample:** A unit has `After=postgresql.service` but no pulling requirement. Starting it alone may not start PostgreSQL. Even with both edges, Spring may still be waiting for database migration. Service ordering is not application readiness.

## 5. Service types: the start-completion contract

`Type=simple` considers the start initiated around the creation of the service process, before a later `execve()` failure can necessarily be treated as a failed start job. `Type=exec` waits until execution of the configured process succeeds; it can surface missing executable or user/credential setup failure earlier, but **does not wait for Spring Boot readiness**. Both types usually suit a Java foreground process; `Type=exec` can make launch errors more visible on supporting systemd versions. Verify target host support.

`Type=forking` expects a service to daemonize; it is inappropriate for a foreground `java -jar` unless the application legitimately forks and provides reliable main-PID tracking. `PIDFile=` may help a forking service but is not a readiness signal. `Type=oneshot` represents finite setup or migration work; `RemainAfterExit=yes` can preserve an active logical state after process exit without implying a live worker. `Type=notify` requires **explicit** readiness notification (usually `sd_notify(READY=1)`) by an authorized process; systemd does not infer it from an HTTP endpoint. `Type=dbus` waits for bus name ownership; `Type=idle` postpones job invocation for console-output sequencing, not readiness. Some current systemd releases also support newer notification and execution features—confirm availability rather than silently assuming version-independent behavior.

For inherited PetClinic `java -jar` launched in the foreground, compare `simple` and `exec`. Do **not** claim PetClinic emits native `READY=1` without inspecting and testing an actual notification integration.

## 6. ExecStart is not a shell script by default

`ExecStart=/usr/bin/java -jar /srv/petclinic/gateway.jar` instructs the manager to execute a program with arguments under its configured environment. It is not automatically parsed by Bash: redirection `>`, shell pipes, `&&`, process substitution, globbing and arbitrary expansion do not behave as in an interactive shell. systemd has its own quoting and specifier/environment substitution rules, which are **not equivalent** to shell evaluation. If shell functionality is actually needed, invoke an explicit shell; otherwise favor a direct foreground executable so the main process and termination target are unambiguous.

An executable's **absolute path**, permissions, unit `User=`, `Group=`, `WorkingDirectory=`, filesystem permissions and `Environment=`/environment-file handling all affect success. An invalid `WorkingDirectory` can cause a start error before the JVM is launched. On failure, inspect `status=200/CHDIR`, `203/EXEC` and other manager-specific diagnostic statuses using the journal and `ExecMainStatus`; these are systemd's execution-stage results, not Java exceptions.

**Working-directory trap:** Running a script successfully after `cd project` in your shell does not establish that `ExecStart=./script` or a relative config path works under a system unit. systemd does not inherit your interactive shell session by default.

## 7. Execution identity, environment and secret boundaries

A service commonly runs under a dedicated non-root `User=`, with explicit `Group=`, `WorkingDirectory=`, and narrowly necessary permissions. A system service's environment is not an interactive user's profile: `.bashrc` or a terminal-specific `JAVA_HOME` is not silently guaranteed. `Environment=` and `EnvironmentFile=` provide values, but they can expose secrets through manager APIs, process inspection or configuration access. Do not put cloud credentials, database passwords or model API keys in a lesson unit file. Where appropriate use systemd's credentials facilities, a restricted environment source or a secrets manager based on actual threat model and host capabilities.

`ExecStart` identity is the service's main process. Avoid calling `su` or launching an untracked tree merely to change user. Filesystem privileges, home directory assumptions, relative paths and `PATH` are part of the startup contract. Verify them with explicit `systemctl show -p User -p Group -p WorkingDirectory -p Environment` **while preventing secret values from entering published evidence**.

Use only disposable, unprivileged user units in the teaching lab; user managers are not interchangeable with system units for privileged directives, kernel resource limits or dependency targets.

## 8. From unit activation to main PID: the lifecycle timeline

The useful timeline is: **parse/load configuration → dependency transaction → ordered start job → ExecCondition/ExecStartPre where present → ExecStart → main PID established → active state according to Type → running/exit → Result → optional RestartSec delay → replacement start → stop/cleanup**. These events can be close in time but are not identical. Time stamps should be captured with the precise property names and journal monotonic/realtime caveats.

`systemctl show` can expose `MainPID`, `ExecMainPID`, `ExecMainCode`, `ExecMainStatus`, `ActiveEnterTimestampMonotonic`, `InactiveExitTimestampMonotonic`, `InvocationID` and `NRestarts` depending on version/state. A change in MainPID together with new invocation records may prove a restart; it does not by itself explain *why* it restarted or whether the service became useful.

`ExecStartPre=` is not a place to launch long-lived children assumed to survive into the main process phase; lifecycle cleanup rules apply. `ExecCondition=` can skip a start depending on exit status, which should not be conflated with a JVM crash. Diagram the unit state transitions separately from HTTP availability.

## 9. Restart= is a conditional policy, not self-healing

`Restart=no` leaves a failed process stopped unless something else starts it. `on-failure` commonly retries a nonzero exit, non-clean signal termination, timeout or watchdog failure, subject to other settings and documented exclusions. `always` restarts after both clean and failure exits (with specific exceptions for explicit manager stop and other documented cases). `on-abnormal` targets signal/timeout/watchdog cases; `on-abort` is narrower; `on-success` restarts after clean exits. The exact clean status set may be widened by `SuccessExitStatus=` or modified by `RestartPreventExitStatus=` and `RestartForceExitStatus=`. These directives should be chosen with an explicit failure taxonomy, not copied blindly.

A clean manual `systemctl stop` should not provoke the same restart response as an unexpected crash. A Java command that exits with `System.exit(0)` despite losing connectivity may look successful to systemd while application functionality is broken. A Java process that exits 1 for a permanent missing configuration will repeat the same failure until corrected. Restart policy reacts to **observable process termination**, not a proof of repaired external conditions.

Illustrative comparison: `Restart=on-failure` retries a disposable program exiting 7, while `Restart=always` additionally retries a normal exit 0. Neither guarantees successful work or a healthy downstream dependency.

## 10. Backoff and StartLimit*: stop a failure from consuming the host

`RestartSec=` delays restart attempts; a fixed two-second delay can still produce a high rate of retries. `StartLimitIntervalSec=` and `StartLimitBurst=` bound accepted starts in an interval (for all types of starts to which rate limiting applies). Once the rate is exhausted, the manager may record `Result=start-limit-hit` and stop retrying until the applicable counter window expires or is reset. Availability and semantics of modern exponential-backoff directives (e.g. `RestartSteps`, `RestartMaxDelaySec`) depend on systemd version and must be inspected on the actual target; do not teach them as universal.

`systemctl reset-failed` resets recorded failure and rate-limit state; it does not repair a bad executable, wrong port, broken credentials or missing external dependency. `StartLimitIntervalSec=0` disables rate limiting on relevant versions and is a risky teaching recommendation for a production host. A resilient choice balances recovery from transient failures with preventing CPU, disk, log and network thrash.

**Predict:** a service exits 7 within 100 ms, `Restart=on-failure`, `RestartSec=1s`, `StartLimitBurst=3`. Expect repeated invocations and, if starts fall within configured interval, eventual rate limiting. The precise count/timing must be observed in an actual manager; do not declare exact journal lines from this prediction.

## 11. Stop behavior: signals, cgroups and bounded cleanup

`systemctl stop` requests an orderly stop job. For a typical service, systemd sends a configured termination signal such as SIGTERM and, after `TimeoutStopSec`, may escalate to SIGKILL when enabled. `KillMode=control-group` commonly terminates processes in the unit cgroup, whereas `process` and `mixed` have distinct implications and risks. The service cgroup is **not** the same as a POSIX process group, and a child can remain even if a shell wrapper has exited unless the manager's ownership policy handles it.

`ExecStop=` may run during a stop transaction, but it must not be confused with a synchronous graceful HTTP drain guarantee. A direct foreground Java process usually makes supervision clearer than a shell that backgrounds Java and exits. Verify the effective `KillMode`, `KillSignal`, `SendSIGKILL`, `TimeoutStopSec` and `ControlGroup` properties rather than guessing.

Do not run stop/restart experiments against system services or shared applications. This lesson demonstrates disposable ownership only; Part 1.1.7 will investigate readiness and graceful shutdown in detail.

## 12. Cgroup ownership, MainPID and descendant processes

Modern systemd uses control groups to track service resource/process membership. A cgroup can contain several tasks or processes even when `MainPID` is one process. `systemctl status` may display a `CGroup:` tree; `systemctl show -p ControlGroup` reports the unit path when available. This illustrates the boundary between systemd's service-level process ownership and kernel task ancestry from Part 1.1.5.

Do not infer the service's entire population from `ps --ppid MainPID` alone: descendants can be reparented and still belong to a cgroup, and threads are not independent Java microservice instances. Check a cgroup path only with permissions and without assuming unified cgroup v2 availability. A user-manager cgroup may have delegated subsets of functionality and cannot demonstrate the exact host resource policy.

Resource accounting, `MemoryMax=`, `CPUQuota=` and pressure analysis are introduced only as relevant boundaries; their full mechanics belong to later Cluster 1.1 parts. A cgroup membership observation is not evidence that all resource limits were exercised.

## 13. Journald: reconstruct an invocation without inventing causality

`journalctl -u foo.service` filters messages related to a unit, and `journalctl --user -u foo.service` can inspect a user unit's journal when supported and accessible. `-o short-precise`, `--since`, `--no-pager`, `-b` and invocation-specific selectors can help compare events. Unit start records, systemd execution-stage errors, the program's stdout/stderr and supervisor restart decisions may appear with distinct provenance.

Correlate at least three signals: `systemctl show -p Result -p ExecMainStatus -p NRestarts -p MainPID -p InvocationID`, a time-bounded `journalctl` extract, and an independent program marker such as a counter in a private temporary directory. A single restart counter may reset under some conditions or versions; preserved journal records and invocation identifiers can offer stronger context. Correctly interpret realtime and monotonic timestamps, PID reuse, journal retention/permissions and truncated output.

Never paste unredacted environment variables, secrets or external service request payloads into public CI artifacts. Journald logs should carry experimental, not customer, data.

## 14. The anatomy of a failed start: 203/EXEC and 200/CHDIR

Consider two controlled negative cases. In one, the effective `ExecStart` points at an absent executable; the manager can report a systemd execution-stage failure with a code like `203/EXEC`. In the other, `WorkingDirectory` is inaccessible or missing; a `200/CHDIR` failure may occur. Neither error proves a Java exception or failure in a Spring controller. A wrong `User=` can fail before launch as well.

A correct differential investigation begins with `systemctl cat UNIT` (effective configuration), `systemctl show -p FragmentPath -p ExecStart -p WorkingDirectory -p User -p Result -p ExecMainStatus UNIT`, then the unit journal. Verify file presence/permissions under the configured user and actual OS. Do not globally relax permissions or restart every daemon because one training unit is misconfigured.

This laboratory's wrong-path examples use **explicitly disposable user units**; the default CI path only validates offline artifacts. Real failure codes are predictions until captured by a running systemd user manager.

## 15. Ordering failure versus service readiness: the PetClinic boundary

The current PetClinic fork contains Config Server, Eureka Discovery, Customers, Visits, Vets, Gateway, Admin and optional GenAI. Its `scripts/run_all.sh` starts local foreground JAR processes via `nohup java -jar`, pins external Config Server revision, waits for `/actuator/health` and tracks **owned** PIDs using procfs identity and pidfds. This script's safety behavior must be preserved. Its previous bounded GitHub Actions JVM smoke demonstrated a narrow Gateway → Customers HTTP response, not systemd supervision.

In the actual runtime graph: Config Server's HTTP availability, Eureka registration/convergence, Gateway startup and a successful Customers request are independent stages. Installing `After=config.service` without real readiness integration does not make Gateway responses reliable. Replacing `run_all.sh` with `systemd` would change ownership, environment and stop behavior and requires its own justified, verified design—not an incidental lesson patch.

**Decision for Part 1.1.6:** retain PetClinic unchanged; demonstrate supervisor mechanisms through a disposable non-privileged user unit with direct executable, independent evidence. This avoids a speculative permanent service integration. For Part 1.1.7, plan an explicit readiness contract and controlled application fault/restart evidence rather than assuming systemd solves discovery timing.

## 16. Architectural alternatives: shell, systemd, Compose, Kubernetes

A shell plus `nohup` is useful for ad hoc local launches but needs explicit tracking, ownership, readiness, log and cleanup behavior. The fork's hardened local launcher already addresses several of these concerns. systemd is a **host service manager**: it adds unit dependency transactions, service policies, journal integration and cgroup-scoped ownership on a supporting host. Docker Compose is a container-orchestration configuration for a local environment, not the same manager state model. Kubernetes controllers reconcile declared desired state with Pods and workload resources through separate control loops; this is **future curriculum scope**, not a systemd feature.

Choose the simplest legitimate ownership boundary. A Linux host application under a service manager may benefit from systemd's restart/rate-limiting and journal. A container may intentionally launch Java directly with runtime/container orchestration providing restart. Nesting systemd into a container as a default training shortcut adds PID1 and cgroup complexity without proving better health semantics. Do not migrate PetClinic infrastructure to a different paradigm just to teach a supervisor directive.

## 17. Lab design: safety, prerequisites and honest evidence

The supplied companion laboratory is intentionally unprivileged. The default `labs/1.1.6/run-local.sh` performs deterministic source/test checks and prints **BLOCKED: live user-manager exercise not executed** when no opt-in is requested. Set `RUN_SYSTEMD_LAB=1` only on a disposable Linux VM with a functioning `systemctl --user` manager and journal access. The runner uses a uniquely named transient unit, confines all marker files to its own temporary directory, and stops/resets only that unit. It never uses `sudo`, `systemctl` without `--user`, broad `pkill` or `docker compose down`.

Check `systemctl --version`, `systemctl --user is-system-running` or another non-destructive user-bus probe, `journalctl --user` accessibility and the exact manager scope before execution. Stop on unavailable user manager rather than claim success. Even on a live VM, a user unit may not support all system-wide policies. If a conditional experiment is blocked, retain its predicted steps in the manuscript but classify the runtime claim as BLOCKED, not verified.

No systemd user manager was established by inspecting repository source alone. Never confuse a valid `systemd-analyze verify` result with a real restart test.

## 18. Lab A — direct process versus managed service

Run a small foreground helper directly in a private shell, record its exit code and parent; then run it as a disposable user service and compare unit `MainPID`, `ActiveState`, `Result`, `ControlGroup` and journal records. Predict that a one-shot helper's successful exit may leave no resident process. For a long-lived helper, expect the service to remain active until explicit stop or unexpected exit.

**Negative check:** A process that still exists is not necessarily application-ready. The lab deliberately does not expose an HTTP readiness endpoint. Use `systemd-run --user` to create transient units only in an isolated user manager and clean them afterward. Record exact unit names to avoid interpreting a previous run's journal messages as a new run.

Evidence must show two distinct execution owners with timestamps and exit classifications; if live manager execution is blocked, only the source/design is established.

## 19. Lab B — dependencies and start ordering

Compare a transient unit's `After`, `Wants`, `Requires` and `DefaultDependencies` properties via `systemctl --user show`. A dedicated pair of disposable user services is preferable if testing actual job ordering; do **not** assume a transient unit proves a host network target's readiness.

Predict: `After=helper.service` without a pulling requirement may be inert when helper is not in the job transaction. Adding `Wants=helper.service` can pull it in, while `Requires=` changes stronger failure propagation. The laboratory worksheet must record the actual job graph and log ordering if executed; the simpler automated smoke does not pretend to have proven arbitrary dependency graphs.

**Disproof prompt:** Show a case where the ordered unit has started while its application HTTP dependency remains unavailable. Answer requires a second application-level probe, not just `ActiveState`.

## 20. Lab C — bounded restarts, counter and limiting

A disposable helper exits with a selected code; a transient user service uses `Type=exec`, `Restart=on-failure`, `RestartSec=1s`, and finite `StartLimitBurst`/interval properties. Store invocation markers under a private temporary directory and inspect unit `NRestarts`, `Result`, `ExecMainStatus`, `MainPID`, `InvocationID` and journal after a bounded observation window. The helper is not a PetClinic JVM; no data or credentials are used.

Test the contrast with an exit code 0 using an independent disposable unit and the same restart policy. Predict an `on-failure` unit does not restart a clean exit, while a nonzero exit triggers the configured policy and may eventually hit its rate limiter. The exact results must come from **captured manager observations**; a handwritten timeline is instructional simulation only.

All runs must use a unique bounded unit name, finite retry configuration, upper-bound wall time, and explicit cleanup. Never run a deliberately failing unit with unlimited restarts against a shared host.

## 21. Lab D — restart is not proof of recovery

Design a helper that exits 7 whenever a required file is absent. Its restart attempts remain futile until the file appears, even if start jobs succeed and new PIDs are assigned. A separate scenario can return code 0 while omitting a readiness marker: `ActiveState` or clean exit still does not imply a useful business transaction.

Record the test's precondition, predicted exit status, observed manager Result and journal, deliberate remediation, and second observation. This is a controlled illustration of **fault-class-aware restart design**. Do not use PetClinic production credentials or change the actual service's readiness settings.

## 22. Lab E — inspect, correlate and clean up

For each disposable unit, capture `systemctl --user cat UNIT` or its equivalent transient-unit property dump, `systemctl --user show UNIT -p FragmentPath -p ExecStart -p MainPID -p ActiveState -p SubState -p Result -p NRestarts -p ExecMainStatus -p ControlGroup -p InvocationID`, `systemctl --user list-dependencies UNIT`, and time-bounded `journalctl --user -u UNIT --no-pager -o short-precise`. Record `systemctl --version`, distribution/kernel, the exact unit name, and observation time.

If `cat` cannot show a generated transient unit the same way as a persistent fragment, use `show` and document the limitation. Cleanup includes `systemctl --user stop UNIT` and `reset-failed UNIT` only for the exact owned disposable units. Verify no helper marker references active owned work remain.

Make the evidence falsifiable. Missing journal permissions, unavailable D-Bus user manager or absence of the target `RestartSteps` feature are legitimate BLOCKED/unsupported outcomes, not test failures to be concealed.

## 23. Troubleshooting ladder: collect independent signals

For a real incident start with: **(1) identify the correct manager and unit; (2) inspect effective configuration; (3) inspect service state and process identity; (4) correlate journal and invocation; (5) test actual application health separately; (6) compare competing hypotheses; (7) select a safe change; (8) verify a recovery transaction and its failure mode**.

The hypothesis table should distinguish: missing executable (pre-exec error), wrong WorkingDirectory (CHDIR error), intentionally clean oneshot exit, crash exit 7 with restarts, rate-limit-hit after repeated attempts, application HTTP unready while unit active, failure of a required unit, and stop requested by an operator. Evidence that disproves one hypothesis is more valuable than a generic screenshot labeled red.

At Staff level, require explicit owner/authority identification and rollback time. A permanent change to a production unit should be reviewed as a configuration migration, not a quick terminal edit.

## 24. Adversarial assessment and worked decisions

**Case 1:** The Gateway has `After=discovery.service`, but Eureka never started. **Answer:** `After` does not pull in another unit. Inspect Wants/Requires and actual job transaction. Even with both, verify Eureka application readiness separately.

**Case 2:** `systemctl start gateway.service` succeeds for `Type=exec`, yet port 8080 refuses connections. **Answer:** successful exec is not Spring readiness; check journal, main PID, Config/Eureka timeline, and independent HTTP health.

**Case 3:** A service exits 0 after fatal loss of connectivity, with `Restart=on-failure`. **Answer:** manager may not restart; fix application failure signaling or add justified health supervision at an appropriate layer rather than asserting systemd noticed the business fault.

**Case 4:** `Result=start-limit-hit`. **Answer:** identify actual repeated failure and limiter before `reset-failed`; resetting alone invites thrashing.

**Case 5:** `203/EXEC` appears. **Answer:** check configured executable, User, filesystem access and actual unit context, not Java stack traces.

**Case 6:** An orphan process remains after a wrapper exits. **Answer:** inspect cgroup and KillMode, launcher relationships, and effective unit configuration before broad process termination.

**Case 7:** In a container lacking systemd PID1, `systemctl` cannot connect to the bus. **Answer:** an absent manager is an environment limitation, not evidence of application failure.

**Case 8:** A browser widget shows "healthy" based on `ActiveState=active`. **Answer:** the widget confuses supervisor liveness with application readiness. Redesign its labels.

Independent mastery requires explaining each answer with command-level evidence and a counterexample; correct multiple-choice selection is not mastery certification.

## 25. Staff-level service policy decision record

For a candidate host-supervised Gateway, propose `Type=exec` for direct foreground Java (subject to host version), `Restart=on-failure` rather than indiscriminate `always`, bounded `RestartSec` and a nonzero rate limit, a least-privilege user, a defined working directory, and a startup dependency graph whose ordering does not pretend to solve readiness. These are **design options** for a future reviewed deployment; they are not changes made to PetClinic.

Contrast with `Type=notify` after a real readiness integration: it may more accurately represent completed initialization but requires an actual notification implementation and independently verified failure/stop semantics. Avoid `forking` for a foreground JVM merely because the previous launcher used `nohup`. Choose a stop window and KillMode based on verified child ownership and shutdown behavior rather than defaults that sound safe.

Document rejected alternatives, failure risks, log limits, security boundaries, verification plan, rollback, blast radius and the conditions for introducing host systemd into the engineering platform. A short architecture decision can be more valuable than a 50-line unit file with unverified options.

## 26. Knowledge freeze, experiment ledger and handoff to Part 1.1.7

The durable fact established here is that **systemd's unit and job state is a distinct control plane from Linux task execution and application readiness**. In the repository the local user-manager lab runner is reproducible by design; whether it has executed depends on the appended evidence record. Do not convert its expected log examples into actual observations.

Before the lesson checkpoint, verify the canonical manuscript and section navigation, provenance reference, registry status, source links, unit test and desktop regression. If a real manager cannot be accessed, record live service restart behavior as BLOCKED and do not claim runtime-verified systemd. The prior bounded PetClinic JVM smoke remains a separate, earlier runtime observation.

**Next:** Part 1.1.7 — Startup readiness, crash loops and graceful shutdown contracts. It will investigate application readiness and shutdown contracts that this part carefully distinguishes from supervisor liveness.

---

## Reference sources and reproducibility

- systemd manual family: `systemd.service(5)`, `systemd.unit(5)`, `systemd.exec(5)`, `systemd.kill(5)`, `systemd.resource-control(5)`, `systemctl(1)`, `journalctl(1)` on the **actual target host version**.
- Project source: [PetClinic current-state and evidence authority](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/2135a56aae986e292dd91761ff4a2ad549447354/docs/governance/CURRENT_STATE.md) and [bounded stabilization smoke](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/2135a56aae986e292dd91761ff4a2ad549447354/docs/stabilization/STABILIZATION_EVIDENCE_V1.md).

**Explicit exclusions:** No host system unit creation by default; no root privileges; no modifications to PetClinic business semantics or local process owner; no container PID1 runtime, graceful HTTP drain, Kubernetes, AWS, cloud expenses or learner mastery claim.
