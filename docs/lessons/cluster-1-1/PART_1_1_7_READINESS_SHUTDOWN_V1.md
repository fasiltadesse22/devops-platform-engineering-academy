# Part 1.1.7 — Startup readiness, crash loops and graceful shutdown contracts

**Academy · Cluster 1.1 · Chapter C02 · prerequisite 1.1.6 · authored lesson**

**Scope authority:** [Cluster 1.1 blueprint](../../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md). **Experiment:** [bounded local lab](../../../labs/1.1.7/run-local.sh). **Evidence:** [execution record](../../../evidence/cluster-1-1/part-1-1-7/EXECUTION_EVIDENCE_V1.md). **PetClinic:** source-inspected without Java/module changes; historical bounded smoke is not a new runtime test.

**Evidence rule:** diagrams are models; expected outputs are predictions; lab observations must be captured separately, and an existing JVM smoke does not prove new readiness, restart or shutdown behavior.

## 1. Incident: the process restarted, but the customer still sees 503

At 09:00 the Gateway Java process starts. At 09:00:02 the operating system reports a live PID. At 09:00:11 the actuator endpoint returns an HTTP response. At 09:00:18 Eureka discovers usable dependencies, and at 09:00:21 a representative Gateway→Customers request succeeds. A monitoring agent that equates any one of these events with complete recovery gives a different answer from a customer-facing transaction probe. The purpose of this lesson is to establish what each observation **actually proves**, then to design a falsifiable startup and shutdown contract.

Our primary incident question is not "Did a process start?" It is **"At what instant can this instance safely receive the intended work, and what is the evidence that no new work is accepted after shutdown begins?"** A restart policy repairs a terminated process only to the extent that a new process can become useful. A healthy PID may be stuck, a successful TCP connection may precede application initialization, and a health endpoint may be green while a critical route fails. The same distinctions apply to an operator using `nohup`, a host systemd service, a container runtime, or a Kubernetes controller; only their ownership and probe semantics differ.

## 2. Prerequisite bridge: PID ownership, signal, supervision, and evidence

Part 1.1.4 taught the difference between signaling, actual exit, and parent-observed status. Part 1.1.5 distinguished child lifecycles and process ownership. Part 1.1.6 added the systemd job/state model and restart/rate-limit rules. None of these alone certifies that a web service can serve a request. We now cross the **application contract boundary**: the service itself must communicate readiness and must manage acceptance and completion of work during shutdown.

Keep four layers separate: **kernel task** (PID exists and can be scheduled), **supervisor** (a controller considers its desired process running), **HTTP interface** (a specific endpoint accepts and responds), and **business path** (a representative request traverses the expected dependency chain). A timeout at any layer may mean a different condition. An HTTP `200` from `/actuator/health` is an observation about the configured health contributors; it does not automatically verify every Gateway route, database query, or business invariant.

## 3. State vocabulary: created, booting, live, ready, draining, terminated

A useful finite-state model is `CREATED → BOOTING → LIVE_NOT_READY → READY → DRAINING → TERMINATED`. A fault can take `BOOTING`, `READY`, or `DRAINING` to `FAILED`, and a supervisor may create a **new instance**. These are teaching states, not universal kernel or Spring states. Real implementations can temporarily regress from ready to unready without the PID changing, and availability can depend on an external dependency's state at the moment of the probe.

**Invariant 1:** If a process is not running, that exact instance cannot accept new application requests. **Not its converse:** if a PID exists, it may not be listening or accepting. **Invariant 2:** A readiness assertion must define the capability tested, such as accepting Gateway requests for customer owners within a bounded latency. **Not its converse:** a successful probe does not certify that all future requests will work. **Invariant 3:** A drain signal or state transition is not proof that in-flight work completed; evidence must include acceptance and completion timestamps.

Diagram the arrows as **observed transitions**, not assertions of scheduler guarantees. Capture the observation method, target instance identity, clock source, sampling frequency, and failure tolerance.

## 4. Liveness, readiness, startup and synthetic transaction probes

**Liveness** answers whether a running process should be considered deadlocked or unable to recover without replacement. A liveness failure may trigger destructive replacement. **Readiness** answers whether that instance should receive *new* traffic now. A readiness failure can remove it from a routing target set without necessarily killing it. **Startup** probes provide a window for slow initialization before aggressive liveness policy begins. These terms appear in various orchestrators, but a Linux process has no built-in HTTP-readiness concept.

A **synthetic transaction** (e.g. GET Gateway→Customers owners with expected status/schema) tests a higher-level end-to-end capability than a local health endpoint. It may require external configuration, Eureka registration, authorization, database state, and route routing. Different probes impose different load, security and isolation costs. Never make a destructive transaction the default health probe. Document whether a health endpoint includes downstream dependencies, caches an answer, or merely reports local runtime liveness.

An operator should be able to answer: Which URL? Which source of traffic? What response code and body predicate? Which timeout? How many consecutive failures? Which instance and deployment version? Without these, the word *healthy* is not an auditable statement.

## 5. Why a TCP socket and HTTP response are not readiness

An open listening port establishes that a socket was bound and can accept connections under tested conditions. It does not establish application wiring, datasource availability or route registration. An HTTP response from a server may be `503`, a redirect, `401`, a static UI response or a generic health response unrelated to the required customer operation. A plain `curl -f` treats many non-2xx statuses as errors but does not validate a JSON schema. DNS resolution, TCP handshake, TLS, HTTP routing, authentication and business availability are separate stages.

A service may have a live PID, closed listening port, listening socket with delayed handler, `/health` 200 but `/api/.../owners` 503, or all checks green and unacceptable p99 latency. Construct a **capability matrix** rather than a single green/red flag. In the exercise, the helper exposes distinct `/live`, `/ready`, `/transaction` endpoints and changes readiness independently of PID presence; it proves this distinction without pretending to run PetClinic.

## 6. Dependency availability is a time-varying predicate

Config Server availability can be a prerequisite to retrieving remote configuration. Eureka can be reachable while registration/convergence is incomplete. Gateway can complete its Spring initialization but lack a usable discovery-resolved route. A dependency that was ready at process start can later fail. Consequently, dependency health is a **predicate sampled in time**, not a static property of a dependency graph.

If a service A has a start-order edge to B, the edge governs which launch job is attempted first. It does not guarantee B's business API is ready, nor that B will remain ready afterward. The orchestration decision may be to wait for a bounded readiness condition, tolerate temporary absence with explicit retry/backoff, fail startup fast on irreversible configuration error, or degrade one noncritical feature. Choose based on the actual business capability and timeout budget.

For PetClinic, the source-inspected sequence is Config Server → Eureka → API Gateway, with independent Customers/Vets/Visits service lifecycles. A successful Config HTTP probe and a successful Eureka local health probe are not equivalent to Gateway→Customers route success.

## 7. Source-grounded PetClinic startup topology and actual launcher

At the inspected PetClinic baseline `2135a56aae986e292dd91761ff4a2ad549447354`, `scripts/run_all.sh` selects executable Maven-built JARs; launches owned local JVMs using direct `java -jar` under `nohup`, with a pinned Config Server external configuration revision; records exact PID/JAR/starttime via `managed_process.py`; checks `/actuator/health` with a bounded readiness timeout; then launches remaining services in a defined sequence. It protects against collision with prior ownership markers and avoids unscoped process termination. These are **source-inspected features**; a particular new run's success requires its own evidence.

The earlier stabilization CI captured a bounded real JVM smoke: Config Server, discovery and Gateway reached certain observed health states, and an HTTP Gateway→Customers owners operation returned a JSON array. That record supports a single prior runtime trace; it is not a repeated availability SLO, not a proof that every subsequent startup succeeds, and not an experiment in graceful drain. Read the immutable historical CI run and exact external configuration ref before interpreting it.

No permanent PetClinic code change is required merely to define this lesson's contracts. We retain the hardened launcher and create an isolated evidence-generating lab that avoids shared business data. An explicit production readiness/drain design would warrant a separate reviewed implementation and runtime verification.

## 8. A timeline is more precise than a startup screenshot

Build a monotonic time axis (milliseconds from experiment start) and record **PID observed**, **port listening**, **health response**, **dependency availability**, **Gateway route success**, and **consumer admission** separately. A sample diagram might be:

```text
t=0  launch request
t=80       PID exists
t=220                    port accepts TCP
t=560                                   /actuator/health=200
t=710                                               Eureka route registered
t=900                                                           /api/customer/owners=200
```

These numbers are deliberately illustrative and must **never** be presented as the PetClinic observation. Actual observations require timestamps, exact command, process identity, endpoint, status and timeout. A single polling interval gives interval-censored transition times; a probe at t=560 means readiness happened **no later than** that observation, not necessarily exactly at t=560. Distinguish wall-clock timestamps for cross-process correlation from monotonic elapsed time for duration measurement.

A timeout is an observation limit, not the moment a service was declared failed by its own logic. When the deadline expires, record the last observed PID/state and the exact failing URL rather than inferring a crash.

## 9. Retry loops: failure classification, exponential backoff and jitter

An immediate retry loop amplifies an outage and can exhaust CPU, logs, connection pools and downstream capacity. A better retry policy is conditional on the *failure class*: transient network resets, HTTP 503 and leader election are sometimes retryable, while missing credentials, invalid schema or bad configuration may be permanent until an operator changes the environment.

A bounded exponential schedule uses `delay_n = min(maxDelay, base × 2^n)` (zero-indexed) with random jitter under the chosen distribution. Establish maximum attempts, total deadline, per-attempt timeout and an overall budget. Jitter de-synchronizes a fleet after a shared restart. Keep retries below the **end-to-end request deadline** and avoid stacking unaware retry loops across Gateway, client and downstream services. If two layers each retry three times, some failures can create nine downstream attempts for one incoming request.

Systemd restart delays apply to **process restarts**; Spring/HTTP retry backoff applies to **requests or connections**; a readiness poll applies to **observations**. These are different loops with different side effects. Domain-level retry correctness and idempotency policy are outside this lesson's contract and belong to Course 2.

## 10. Crash loops: distinguish intentional restarts from permanent faults

A crash loop is repeated process replacement without stable useful availability. Symptoms include changing PIDs, repeated startup logs, exit codes, rapid supervisor actions and absence of a successful transaction. Causes include a missing configuration branch, unavailable downstream service, too-tight startup timeout, memory pressure, bad deployment artifact, bind failure, or a probe whose own timeout is shorter than normal initialization.

Never declare a crash loop from a single restart event. Inspect a **bounded window** of instance identifiers and restart timestamps, the first causal error, resource conditions and probe outcomes. A rate limiter can stop further restarts but does not repair the underlying cause. `Restart=always`, a container restart policy, or a Kubernetes Pod restart does not make a permanent configuration error transient. An unhealthy-but-running service may exhibit **zero** restarts and still fail every business request.

Adversarial case: new PID and recent start timestamp appear at the same time that `/actuator/health` returns 200. Without an independent Gateway operation, the claim 'customer routing recovered' is unproved. Reproduce a transaction and correlate it to the new instance.

## 11. Startup deadline design: budgets, slow initialization and observability

For each critical stage assign a plausible **budget** rather than a guessed global sleep. Define Config fetch timeout, discovery convergence observation, Gateway initialization window and route acceptance deadline. An outer budget must account for retries, probe interval, JVM warm-up, CI runner contention and the external Git configuration checkout. The earlier PetClinic stabilization had a failed short cold-start attempt followed by a successful longer bounded run; that history is evidence that operational timing matters, not that a fixed value will work everywhere.

A good start contract has an explicit success predicate, a deadline, a sampling rule and a documented failure report. Example: "Within N seconds after launch, after externally pinned config revision X, the Gateway exposes /actuator/health with status 200 AND an authenticated/authorized GET through Gateway to Customers returns a JSON array; preserve the exact response status, sample time, identity and failure trace." Values N and exact endpoint semantics must be tied to environment, not invented.

Distinguish a **startup probe** that controls when liveness killing begins, a **readiness probe** that controls traffic admission, and a **higher-level smoke** that validates a critical route. A slow cold-start must not be punished by a liveness deadline that is logically impossible to meet.

## 12. Controlled Lab A: prove PID liveness before readiness

The companion lab starts **only** a short-lived local Python HTTP server under the current user, uses the server's process PID, and polls HTTP endpoints on an ephemeral loopback port. It intentionally delays readiness after the listener starts. Prediction: `os.kill(pid,0)` or process poll can indicate a live process while `/ready` returns 503 and `/live` returns 200. Once the application marks ready, the same PID may serve `/ready` 200. Nothing in the host's production service registry is modified.

The experiment requires Python 3 with the standard library and uses parent/child ownership, an ephemeral loopback listener, finite timeouts and `try/finally` cleanup. Record PID, monotonic elapsed milliseconds, HTTP codes and event order. The result is evidence about the toy server, **not PetClinic's startup timeline**. If the experiment cannot execute in CI, label it blocked and keep the prediction separate.

## 13. Controlled Lab B: dependency failure while the process remains alive

The lab's transaction endpoint represents a dependency-gated user operation. After readiness is established, the test flips the dependency into a failed state. Prediction: the same PID may still answer `/live` 200, while `/ready` and `/transaction` return 503. A liveness policy that kills on every dependency outage can cause churn without repairing the upstream.

Inspect that PID identity has not changed, capture HTTP status and payload at each step, then restore the simulated dependency. If a real PetClinic probe is executed separately, use an isolated environment and do not change shared Eureka or Config Server state as a teaching shortcut. External dependency-failure injection can have a larger blast radius than a local companion lab.

## 14. Controlled Lab C: graceful request drain is a two-sided contract

Before shutdown, a representative request is admitted and begins a bounded operation. Then the server enters **DRAINING**, refusing *new* work while allowing an already accepted request to finish. The lab uses a worker that takes a short, controlled delay and a bounded shutdown deadline. Prediction: a newly initiated transaction receives 503 while the pre-existing request still returns 200; the process exits only after the accepted work is accounted for.

A real production application may have keep-alive connections, HTTP/2 streams, backpressure, proxy load balancing, TLS termination and long-lived tasks. The toy lab does not prove Spring Boot graceful shutdown or upstream load balancer removal. The causal responsibilities are: ingress removes instance from traffic, application stops accepting new work, accepted work finishes or is canceled by deadline, operating-system process exits and supervisor observes termination. Separate **signal received**, **drain started**, **new admission stopped**, **in-flight count reached zero**, and **process exited**.

The lab sends a SIGTERM **only to its own child** and has a bounded SIGKILL fallback after identity-aware parent ownership; it never signals a global PID pattern, production JVM or shared service.

## 15. Controlled Lab D: termination timeout and incomplete work

Test a request whose duration exceeds the configured drain budget. The correct expected behavior is not 'the request must finish no matter what' but an explicit, inspectable deadline. Depending on implementation, remaining work may be interrupted, connections closed, or the supervisor escalate from TERM to KILL. Capture which happened rather than interpreting a shell 137 as proof of OOM.

A local toy server can demonstrate a bounded timeout without attempting to force the JVM into an unsafe state. This lab's default automated test verifies the successful drain branch; an extended timeout branch is documented for a disposable controlled environment. Do not assert exactly-once durable business completion from an HTTP response alone.

For real PetClinic, inspect Spring Boot graceful shutdown configuration, connector/server behavior, Spring Cloud Gateway WebFlux semantics, application lifecycle hooks and downstream interactions before claiming an end-to-end drain contract.

## 16. Signals and JVM shutdown: what remains unproven

SIGTERM is a *request* delivered to an eligible process. A JVM commonly installs termination handling and can invoke shutdown hooks, but successful signal generation is not proof that hooks ran, all WebFlux streams drained, or a downstream payment/order side effect committed. A Spring Boot server can be configured to attempt graceful shutdown, but behavior and timeout support depend on its framework, server and deployment configuration. The absence of a permanent Java change in this lesson is intentional.

Distinguish `TERM sent`, `Spring context closing`, `traffic removed`, `in-flight completed`, `JVM exit`, and `supervisor observed exit`. These timestamps form a causal timeline; they cannot be collapsed into a single 'gracefully stopped' annotation. Shutdown hooks must not be used as an implicit guarantee of arbitrarily long transaction completion.

If a future engineering part introduces readiness groups, health endpoints or graceful-shutdown properties into PetClinic, require actual configuration inspection, test isolation, and runtime verification before changing the evidence classification.

## 17. Readiness and liveness in Spring Boot Actuator

Spring Boot Actuator can expose health contributors and, with availability probe support/configuration, separate liveness and readiness groups (for example `/actuator/health/liveness` and `/actuator/health/readiness`). The precise endpoints, enabled exposure, status-to-HTTP mapping and included dependencies depend on the **actual version and configuration**. Do not assume these endpoints are present on the inherited PetClinic services simply because modern Spring documentation describes them.

`/actuator/health` returning 200 usually indicates the configured aggregator's reported UP status, not a universal business contract. An application can report UP while Eureka has no suitable route, or report a health contributor down during a transient dependency outage. A fragile liveness group coupled to an external database could force restarts during shared database outages. Conversely, readiness that excludes a critical route can cause false positives.

A proper diagnostic table includes effective endpoint configuration, response/status, process identity, Gateway route result, external Config Server revision and observation time. When deployed behind ingress or discovery, route-level readiness is not automatically equal to local JVM readiness.

## 18. Source-based PetClinic timeline worksheet

At the inspected fork baseline, the startup order and known ports appear in `scripts/run_all.sh`: Config Server 8888, Eureka Discovery 8761, customers 8081, visits 8082, vets 8083, Gateway 8080 and Admin 9090. The launcher waits for `http://127.0.0.1:PORT/actuator/health` while verifying owned-process identity; it is not an orchestration controller that continuously re-probes every dependency forever. The external config repository revision is explicitly pinned by `PETCLINIC_CONFIG_REF` with a default checked into the launcher. Confirm the current script before every live experiment.

A defensible worksheet has columns **stage, launch time, PID/starttime, first TCP success, first health 200, first route success, external config ref, exit cause, timeout, runtime provenance**. Write `not observed` when a signal is absent. If one stage fails, inspect its log and upstream dependency rather than inventing subsequent successful stages. Do not reuse the historical successful smoke as today's measurement.

The source mapping supports a planned Gateway restart probe: own the exact test process, capture pre-fault route success, terminate only the owned instance if authorized, capture its exit, supervise a controlled restart, then repeat health and route checks. Without a supervised isolated environment and verified resource cleanup, that remains a plan rather than executed PetClinic runtime evidence.

## 19. Compose depends_on and other misleading orchestration shortcuts

`depends_on` can express service creation/start ordering. Depending on Compose specification and implementation, health-conditioned dependencies can delay creation until a dependency is reported healthy, but this does not guarantee permanent ongoing readiness, business transaction integrity or recovery from later dependency loss. The exact Compose file and healthchecks are the authority for PetClinic, not an idealized blog example.

Kubernetes liveness/readiness/startup probes have controller and routing effects that are different from a host systemd manager. An ingress controller or load balancer can continue routing briefly during a drain if propagation is delayed. DNS and Eureka client caches also create observation gaps. These systems will be implemented in later curriculum; the present engineering task is to formulate the **application-level evidence contract** they will eventually consume.

A separate orchestrator should not be introduced merely to make a browser diagram more dramatic. An unverified deployment YAML is a design artifact, not proof of runtime behavior.

## 20. Pre-mortem: competing hypotheses for a startup incident

**H1 — JVM never executes:** no verified owned PID; inspect launcher error, JAR, file permissions and process marker. **H2 — JVM alive but HTTP unbound:** PID exists, TCP connection refused; inspect startup logs and actual listener. **H3 — health endpoint up, route unavailable:** HTTP health 200 but Gateway→Customers fails; inspect Eureka registration, routes, Customers health and external config. **H4 — slow startup vs aggressive deadline:** the same instance becomes healthy after the watchdog has already killed it; inspect monotonic timestamps and policy. **H5 — external config mismatch:** process starts with wrong source revision; inspect Config Server effective ref and fetched config. **H6 — crash loop:** repeated process exits and new instances; inspect first error and stop retry amplification.

For each hypothesis specify a falsifying observation. A running PID falsifies H1 at the sampled instant but not H2–H6. A successful Gateway transaction in a trace weakens H3 for that instance/time but does not certify the future. Distinguish control-plane state, process state, HTTP status, and route response. Avoid broad kill commands or editing shared service settings while diagnosing a disposable example.

## 21. Pre-mortem: competing hypotheses for a shutdown incident

**S1 — TERM never reached intended process:** target ownership or signal target incorrect. **S2 — TERM received but new traffic keeps arriving:** ingress/Eureka routing removal incomplete, or app not rejecting admission. **S3 — drain started but in-flight work never completes:** hung I/O, incomplete timeout budget or downstream wait. **S4 — supervisor escalated KILL:** stop deadline expired; note whether the process actually received KILL and when it exited. **S5 — process exited 0 but work was lost:** local completion is not durable business completion. **S6 — client retry created duplicate side effects:** cross the domain idempotency boundary; refer to Course 2 without inventing a local fix.

A good investigation collects the owning instance's PID/starttime, application request IDs (redacted), signal generation/handling timestamps, in-flight count, new-admission response, final exit classification and routing-removal timing. It explicitly names any missing piece. A clean supervisor result is not evidence that every request drained.

## 22. Staff-level trade-offs: restart versus removal versus degradation

When an external dependency is briefly unavailable, killing all dependent application processes can make the incident worse. Keeping a process live but unready may be preferable if its local state can recover. If the process itself is deadlocked, liveness replacement may be appropriate. If one noncritical capability fails, controlled degradation can preserve a useful subset, but the readiness predicate must declare what user operations it covers. Always consider load shedding, concurrency, failover amplification, alert fatigue and failure-domain isolation.

Define an operational *error budget* for readiness transitions and a retry *time budget*, not just a boolean. For a fleet, jitter, limits and rollback matter. On a single-host learning environment, avoid assuming a load balancer or redundant instances exist. Treat security as part of the probe contract: a health response can leak dependencies or version details, and a synthetic transaction must not mutate shared data.

An incident commander should receive three statements: **what we observed**, **what this evidence does not prove**, and **the next safe falsifying probe**. Pair a reversible remediation with a measurable recovery condition and rollback threshold.

## 23. Independent mastery: design a falsifiable startup/shutdown SLO

Prepare a one-page operational contract for Gateway: specify the instance identity, external config ref, startup deadline, readiness predicate (including representative route), liveness criterion, dependency tolerances, per-probe timeout, observation timestamp format, stop admission rule, in-flight completion budget and post-stop verification. Define exactly what response/payload is a success and how you will test a negative case safely.

**Exercise A:** Predict the state when PID alive, `/health` 200 and Gateway route 503. **Exercise B:** Compare a slow cold-start under liveness-only checks with startup-probe gating. **Exercise C:** Explain how `After=discovery` can pass while route registration is missing. **Exercise D:** Inspect a new PID after a crash and explain which evidence still proves nothing about customer-facing recovery. **Exercise E:** Construct a drain timeline in which an accepted request finishes and a later request is refused. **Exercise F:** Identify when restarting an application on a downstream outage will amplify load.

**Rubric:** The learner must state at least two competing hypotheses per symptom, a falsifying test, the blast radius, exact evidence and whether the observed result is a toy lab, actual PetClinic JVM, or simulation. Reading this text and clicking correct buttons does not satisfy independent mastery.

## 24. Worked decision guide and failure-budget table

| Symptom | Insufficient conclusion | Better observation | Remediation boundary |
|---|---|---|---|
| PID alive | “Service ready” | HTTP readiness + representative route, tied to PID | Do not restart solely from PID |
| Health 200 | “All routes usable” | Gateway→Customers response and payload predicate | Investigate discovery/route |
| New PID after restart | “Recovery complete” | Compare old/new instance and successful transaction | Correct permanent fault before retries |
| `503` during shutdown | “All work lost” | Track admitted and rejected requests separately | Drain with bounded deadline |
| TERM sent | “Requests finished” | Capture admission closure, in-flight count, exit | Verify owned signal and application contract |
| Rate limit hit | “systemd is broken” | Inspect original failure and restart budget | Fix root cause before resetting |
| Compose dependency running | “Business dependency available” | Health and route at observation time | Add separate readiness semantics |

**Decision example:** Gateway reports 200 from a local health endpoint but a Customers route remains 503. Do not increase `Restart=always` as a reflex. Correlate Config Server version, Eureka registration, Gateway route resolution and Customers availability. If instance-level readiness excludes this route, document the scope limitation before changing routing policy. Recovery is evidenced by a *new* bounded, representative transaction—not merely one more PID.

## 25. Boundaries, evidence matrix and handoff to Part 1.1.8

The present lesson makes a contract rather than promising new orchestrator capabilities. It provides an isolated reproducible lab whose observations can prove local HTTP readiness and controlled drain semantics. It maps those mechanisms to **source-inspected** PetClinic application startup and earlier verified JVM smoke, without changing its Java modules or treating a browser state machine as runtime telemetry.

Before freezing the checkpoint, record exact Git SHAs and CI URLs, compare expected to observed experiment output, preserve previous lesson evidence and ensure typed registry, section navigation and desktop browser tests pass. PetClinic remains unchanged unless an implementation gap demands an independently justified patch. No hosted cloud expenditure, Kubernetes or domain retry/idempotency modification is authorized.

**Next Part 1.1.8:** file descriptor tables, shared open files, pipes and sockets. The recurring readiness question will later reappear when resource exhaustion impacts socket acceptance, but that later mechanism must not be prematurely implemented here.

## Technical references and verification boundary

Consult the installed-version documentation for Spring Boot Actuator health/readiness and graceful shutdown, Spring Cloud Gateway and Eureka, Linux signal semantics, systemd unit behavior, and relevant Compose specification. Do not promote generic documentation into a claim about a deployed PetClinic version. Confirm the actual main-branch source and external configuration revision before any runtime experiment.
