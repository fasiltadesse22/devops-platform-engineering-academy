# Course 3 checkpoint — Part 1.1.8 / Academy V0.12

**Date:** 2026-12-04. **Exact scope:** Part 1.1.8 — File descriptor tables, shared open files, pipes and sockets, Chapter C03, prerequisite 1.1.2, current `docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md`.

**Starting repos:** Academy main `14ca1dd192dfca10ebe132a868fe12af4f65bd0e`; PetClinic main `2135a56aae986e292dd91761ff4a2ad549447354`. **PetClinic unchanged**, no business-domain or inherited deployment modifications.

**V3.1 capability and rebuilding assessment:** Inherited PetClinic Java/Spring Gateway and microservice networking already use OS socket resources; `scripts/run_all.sh` and `scripts/managed_process.py` have prior course-verified ownership safety. Kernel FD tables, `dup`, `fork`, `exec`, `pipe` and `socket` are operating-system primitives, not infrastructure configurations that need removal/reimplementation. **Selected Strategy C — isolated first-principles Linux experiments**; no controlled replacement, superseded deployment files or PetClinic PR. Existing upstream and course-developed architecture preserved; rollback of PetClinic not applicable.

**Academy implementation:** [29 numbered-section canonical manuscript](../lessons/cluster-1-1/PART_1_1_8_FD_OWNERSHIP_V1.md) explains per-process descriptor tables vs shared open-file descriptions vs underlying inode/socket/pipe objects, FD numbering, dup/dup2/dup3, offset/status versus descriptor flags, reference lifetimes, fork and exec/CLOEXEC, pipe EOF, socket listener/accepted ownership, procfs fd/fdinfo, optional lsof, select/poll preview, troubleshooting and Staff-level diagnostic reasoning. React V0.12 continuous manuscript, C03 sidebar tree, interactive FD-to-description-to-inode graph, fork/exec explorer, pipe/socket model, source/evidence inspector and adversarial assessment. Seven previous manuscripts preserved, eight authored parts now 1.1.1–1.1.8, 16 future parts planned. Learner mastery unassessed.

**Reproducible experiment:** `labs/1.1.8/run-local.sh` invokes a bounded disposable Linux Python/procfs laboratory, own temporary file, fork child, explicit child exec probe, pipe, loopback socket, fdinfo and optional filtered lsof. All owned FDs/processes/files close/clean without global signals, limits manipulation or privileged infrastructure. The [evidence record](../../evidence/cluster-1-1/part-1-1-8/EXECUTION_EVIDENCE_V1.md) contains exact CI observations, including `dup` shared offset 4 then 6 after closing original, independent offset 2, fork child inherited offset, CLOEXEC blocked then allowed, pipe EOF after writer closure, separate listener/accepted/client socket objects, procfs fdinfo and **lsof observed**.

**Git integration:** [Academy PR #14](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/14) squash merged successfully; precise implementation merge SHA `aae1b16f24ed3d9472deae3ce558b48e4f542960`. PetClinic unchanged SHA `2135a56aae986e292dd91761ff4a2ad549447354`.

**Verification:** [GitHub Actions run 47281626734](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/47281626734) SUCCESS against exact feature head `32d46be1b96ff275f164caf52a854109aa04a781`: `npm ci`, TypeScript/Vite production build, lint, **33/33 Vitest tests (11 files)**, previous Linux and standalone Java labs, **6/6 actual Linux FD experiment tests**, and **23/23 desktop Chromium tests** including new UI controls and existing lesson regression. Captured kernel `7.0.0-1020-azure`, Python `3.14.4`. Light/dark desktop screenshots recorded. No mobile tests. A GitHub Actions Node 20 deprecation warning did not invalidate the successful job.

**Provenance freeze:** `docs/governance/LESSON_PROVENANCE.json` pins the actual implementation merge; `src/lessonRegistry.ts` remains sole authored/UI authority; blueprint now marks 1.1.8 available. Post-merge evidence and this ledger checkpoint are later documentation commits. Resolve final `main` SHA from live repository; do not embed its future value circularly. Earlier part evidence remains historically accurate.

**Unverified/deferred:** This lab did not inspect PetClinic JVM FD tables, real Gateway route sockets, leaks, or limits. FD exhaustion/EMFILE vs ENFILE is **Part 1.1.9**; PetClinic request-path socket/FD ownership **Part 1.1.10**, deep TCP states **Cluster 1.3**. Previously blocked optional namespace/systemd experiments remain separately blocked. No infrastructure rebuild should be conflated with the kernel lab.

**Next planned part:** **1.1.9 — Limits, ulimit inheritance and FD exhaustion**; start a fresh Governance V2 repository-first preflight with V3.1 controlled-rebuild decision.

---

# Course 3 checkpoint — Part 1.1.7 / Academy V0.11

**Date:** 2026-12-04. **Scope:** Part 1.1.7 — Startup readiness, crash loops and graceful shutdown contracts, Chapter C02. **Prerequisite:** Part 1.1.6. **Authoritative blueprint:** `docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md`.

**Starting main:** Academy `4e808f15bee599a642ecfa512a7446cf801716da`; PetClinic `2135a56aae986e292dd91761ff4a2ad549447354`. The PetClinic fork was source inspected; **unchanged** for this part, including its hardened PID/JAR/starttime ownership safety and preexisting bounded JVM smoke.

**Academy implementation:** 25-numbered-section / complete canonical manuscript `docs/lessons/cluster-1-1/PART_1_1_7_READINESS_SHUTDOWN_V1.md` teaches startup vs liveness vs readiness vs route success, Config→Eureka→Gateway timeline, retry/backoff/crash loops, SIGTERM and bounded in-flight drain, HTTP health, differential incidents and Staff-level operational contract. Interactive React continuous reader, chapter/section navigation, startup milestone model, drain state machine, source/evidence viewer and six adversarial cases added. Seven authored parts (1.1.1–1.1.7); later 1.1.8 planned. Academy version/lockfile updated to 0.11.0. Learner mastery **unassessed**.

**Engineering rationale:** No application Java or process-launcher change: the exact scope is to establish and test readiness/drain contracts safely, with PetClinic source-grounded interpretation. Arbitrary JVM interruption or an unverified shutdown configuration would expand scope without evidence. No cloud, Docker, systemd or shared PetClinic services were modified.

**Actual laboratory:** `labs/1.1.7/run-local.sh` executes real unprivileged localhost HTTP experiments against a disposable Python server with owned PID and bounded cleanup. Verified (A) live PID and HTTP liveness 200 while readiness initially 503, then readiness 200 under same instance; (B) simulated dependency outage causing readiness and transaction 503 while liveness 200 and PID persists; (C) bounded drain refusing new admission while an already-admitted request completes. **Only the toy HTTP service was runtime-verified.** PetClinic JVM actual restart, route readiness during restart and production/Spring graceful drain are **NOT EXECUTED / UNVERIFIED**. Live systemd user manager exercise from Part 1.1.6 remains BLOCKED.

**Git integration:** [Academy PR #13](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/13) safely squash merged to `main`, exact merge SHA `2f084848f2cf52c2a356534e813c0380bd3f314c`. PetClinic unchanged SHA `2135a56aae986e292dd91761ff4a2ad549447354`; no PetClinic PR created.

**Verification:** [GitHub Actions 47278390755](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/47278390755) SUCCESS on exact feature head `15988cf23a3da64922d8d181d9f51b9da935d9c0`: clean install, production TypeScript build, lint, **30/30 Vitest across 10 files**, previous Linux labs, **3/3 new actual toy HTTP runtime scenarios**, and **22/22 desktop Chromium browser tests**. Browser checks included Part 1.1.7 and previous lesson regression. No mobile tests. Evidence file appended after merge; `docs/governance/LESSON_PROVENANCE.json` now pins actual merge commit.

**Context freeze:** historical experiment records and earlier lesson implementations preserved, classifications unchanged. Current-state recovery entry still directs agents to top of this progress ledger and current registry. Later checkpoint commits on `main` must be verified separately from PR gate; the final main SHA must be read live after this ledger commit (not embedded circularly in the commit itself).

**Remaining uncertainty:** PetClinic's specific effective Spring Actuator probes, gateway behavior during a controlled JVM restart, Eureka convergence timing and in-flight HTTP drain are not established by the toy lab. Before any real PetClinic experiment, pin exact runtime environment, external config revision, authorization, workload safety and cleanup.

**Next part:** **1.1.8 — File descriptor tables, shared open files, pipes and sockets**. Resume from latest repository heads, Governance V2 and the canonical cluster blueprint.

---

# Course 3 checkpoint — Part 1.1.6 / Academy V0.10

**Date:** 2026-11-21. **Requested part:** 1.1.6 — systemd supervision, units and restart semantics. **Blueprint:** `docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md`, Chapter C02. **Prerequisites:** 1.1.4 and 1.1.5.

**Initial Academy main:** `0e1d9e7673e9aad3647dec594553b43e60ee0811`; **initial and unchanged PetClinic main:** `2135a56aae986e292dd91761ff4a2ad549447354`.

**Delivered Academy:** Unabridged 26-section mechanism-level manuscript `docs/lessons/cluster-1-1/PART_1_1_6_SYSTEMD_SUPERVISION_V1.md`, continuous reader and chapter/part/section navigation; interactive dependency/ordering model, restart/rate-limit conceptual workbench, actual evidence/source viewer and Staff-level incident assessment. All five earlier manuscripts, React architecture, visual textbook conventions, dark/light mode and desktop target preserved. Academy version/lockfile aligned at 0.10.0. Six authored parts 1.1.1–1.1.6; 18 later parts planned. Human learner mastery unassessed.

**PetClinic engineering decision:** No source or configuration change, no systemd installation. Its owned-process local launcher and 2026-11-20 JVM smoke remain intact. A host supervisor migration would require a separate justified deployment and readiness verification. The fork's final SHA for this part is unchanged: `2135a56aae986e292dd91761ff4a2ad549447354`.

**Bounded lab:** `labs/1.1.6/lab_worker.py`, offline Python test and `run-local.sh` with explicit `RUN_SYSTEMD_LAB=1` opt-in for disposable Linux VM user manager. Offline exit/retry fixture verification succeeded in CI. **Live systemd user-manager restart, rate-limit and journal proof is BLOCKED / NOT EXECUTED** in this checkpoint; the default CI deliberately prints that distinction. Neither PetClinic systemd supervision nor HTTP readiness under restart was measured.

**Verified merge:** [Academy PR #12](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/12) squash merged to `main` as `db3026f2428319fad4aafa85e88dbb9b64c684e9`.

**Verified quality gate:** [GitHub Actions run 44912415763](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44912415763) on PR head `53289fe21fb733a889d4d6d59b09f0defb1e9737` SUCCESS: clean npm ci, TypeScript/Vite build, ESLint, **30/30 unit/curriculum tests**, earlier Linux lab regression, Java sample, Part 1.1.6 offline helper/safety checks and **21/21 desktop Chromium tests** including Part 1.1.6 interactive components. Historical 1.1.5 namespace G remains blocked.

**Post-merge context freeze:** Evidence record augmented with verified CI and blocked-runtime boundaries; `docs/governance/LESSON_PROVENANCE.json` pins the actual lesson merge SHA. The progress ledger is an append-only-in-meaning top checkpoint. Final main SHA is resolved from the live repository head *after* these post-merge documentation commits and must not be embedded circularly in its own commit.

**Remaining:** Real user-systemd restart and journal evidence requires a controlled Linux VM with an accessible user manager. Application readiness and graceful shutdown belong to the next part; no Kubernetes, Compose PID1, production load or human mastery claim was made.

**Next:** Part **1.1.7 — Startup readiness, crash loops and graceful shutdown contracts**. Start with a new repository-first preflight of both main branches.

---

# Continuity & AI Execution Governance V2 checkpoint — no new lesson

**Date:** 2026-11-21. **Scope:** governance-only changes in two independent repositories, Part 1.1.6 not implemented.
**Starting main:** Academy `2db6b0f45a21238cd98f36bf5d6e7682e15ce0d3`, PetClinic `dfd02b0c2328288937b47e4a0c67e10f1119f8f1`.
**Verified independent merges:** Academy [PR #11](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/11), merge SHA `b2c2b50b70cf230cc096ce7afa784868906c1f70`; PetClinic [PR #2](https://github.com/fasiltadesse22/spring-petclinic-microservices/pull/2), merge SHA `2135a56aae986e292dd91761ff4a2ad549447354`.
**Academy gate:** [Actions 44910645428](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44910645428) SUCCESS: clean npm ci, TypeScript/Vite build, lint, registry/provenance unit checks, Linux lab regression, standalone Java sample, desktop Chromium.
**PetClinic gates:** [Process safety 44910643727](https://github.com/fasiltadesse22/spring-petclinic-microservices/actions/runs/44910643727) SUCCESS including new governance check and previous ownership tests; [Maven 44910643700](https://github.com/fasiltadesse22/spring-petclinic-microservices/actions/runs/44910643700) SUCCESS.
**Recoverability:** Academy `docs/governance/CURRENT_STATE.md` is new-session entry, `docs/governance/LESSON_PROVENANCE.json` is a historical index validated against the existing typed lesson registry (not an additional status authority), `src/governanceContinuity.test.ts` checks paths, prerequisite graph and explicit evidence boundaries. PetClinic `docs/governance/CURRENT_STATE.md` links current source and actual CI, with `scripts/test_governance.py` invoked in the existing process-safety workflow.
**Preservation:** Five canonical manuscripts, React visual textbook, Linux experiments, Java/domain code and operational scripts unchanged. No systemd, Docker, Kubernetes or AWS features added.
**Limitations:** Continuity checks verify structure, not technical truth or independent human mastery. CI URLs and older observations require actual run verification for new claims; branch protection API access remains unavailable (403), enforcement **unknown**. The bounded JVM smoke belongs to 2026-11-20 stabilization, not the original 1.1.1–1.1.5 labs.
**Next planned:** Part 1.1.6 — systemd Supervision, Units and Restart Semantics. Must start with repository-first scoped preflight.

---

# Stabilization checkpoint — Academy V0.9 (no new curriculum part)

**Audit starting main:** `b53e91579d4c0dddf1c704f96ff84fc92cbd6681` (2026-11-20).
**Tracked PetClinic fork baseline during this PR:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`; independent PetClinic stabilization is PR #1, with separate CI and ownership.
**PR:** [Academy stabilization #10](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/10).
**Verified feature-branch CI:** [Actions run 44798942826](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44798942826) completed successfully: clean npm ci, TypeScript/Vite production build, ESLint, 28 unit tests in 9 test files, all five Linux laboratory stages, standalone Java sample and 19 desktop Chromium checks.
**R03:** Committed npm lockfile generated with one-time branch-only workflow; removed temporary write-capable generator and changed regular CI to npm ci.
**R04:** Typed lesson registry is canonical for the five authored part IDs, titles, chapters, section navigation, source/evidence paths and lazy component loader. Blueprint status and registry invariants verified; Part 1.1.6 onwards remains planned.
**R05:** Repository-relative Markdown links resolve from original manuscript/evidence/blueprint paths to source-controlled GitHub destinations; unit checks verify every relative link in Parts 1.1.1–1.1.5 against tracked files. Homepage distinguishes authored lessons from learner mastery; stale README counts corrected.
**R08:** Initial JavaScript chunk reduced from 1,141.69 kB (gzip 349.37 kB) to 703.08 kB (gzip 205.27 kB). The remaining chunk-size warning is real; further reference-document splitting is deferred to a separate measured improvement.
**R09:** Additional registry/content/file integrity checks; not a proof of semantic completeness or learner mastery.
**Preservation:** All five canonical manuscripts, laboratory source, previous evidence, roadmap and blueprint remain unchanged. Editorial long-form reading, interactive workbenches, and dark/light themes remain tested. Desktop primary; no mobile gate.
**Deferred:** New permanent URL/deep-link routing, large shared lesson-shell extraction and further code-splitting are P2 and outside this minimal stabilization. GitHub branch-protection enforcement remains unverified through connector permissions.
**Not proven:** PetClinic live Gateway requests, actual JVM/namespace PID 1 behavior, application readiness or learner mastery.
**Verified integration:** [PR #10](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/10) squash-merged into `main` as `8d3fc89bee02366f676e8ccc91452205c55227bf` after [successful Academy quality gate 44799896098](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44799896098): clean npm ci, TypeScript/Vite, ESLint, 28/28 curriculum/unit tests, Parts 1.1.1–1.1.5 Linux labs, Java identity sample and **20/20 desktop Chromium tests**. CI verifies the published lesson links, not the correctness of every technical claim. PetClinic changes are tracked separately in its PR #1; its eventual merge SHA must be verified independently.
**Cross-repository integration after the audit:** PetClinic [PR #1](https://github.com/fasiltadesse22/spring-petclinic-microservices/pull/1) was independently merged as `935dc9707d4bb131e8e06d61bc2dbc721d85e415`. [PetClinic Maven CI 44801760603](https://github.com/fasiltadesse22/spring-petclinic-microservices/actions/runs/44801760603) and [process-safety CI 44801761397](https://github.com/fasiltadesse22/spring-petclinic-microservices/actions/runs/44801761397) passed. [Bounded JVM runtime smoke 44800925965](https://github.com/fasiltadesse22/spring-petclinic-microservices/actions/runs/44800925965) independently verified a Config Server and an HTTP Gateway → Customers request, with actual local process cleanup. These new runtime observations are **stabilization evidence**, not a retroactive change to the original Parts 1.1.1–1.1.5's PetClinic baseline `e8b747ab...` or a claim about the other services under container orchestration.
**Readiness for Part 1.1.6:** Bounded baseline ready for a new isolated systemd lesson or carefully scoped PetClinic supervision experiment. The full Compose/Kubernetes production baseline, systemd restart behavior, app-level graceful request drain and human mastery remain unverified and belong to later explicit work.
**Next target:** Part 1.1.6 — systemd Supervision, Units and Restart Semantics. It remains planned.

---
# Course 3 checkpoint — Part 1.1.5 / Academy V0.9

**Date:** 2026-11-20.  
**Inherited academy SHA:** `9d8f84b8fdf5e31aacf3966bf8bea788ff2f80a7`.  
**PetClinic fork:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`; inspected, unchanged and **not runtime-tested**.  
**Roadmap & Cluster blueprint:** unchanged authoritative V1 specifications. Exact Part 1.1.5 scope retained.  
**Manuscript:** 34 substantial numbered sections covering wait/waitpid/waitid, retained Z records, SIGCHLD coalescing, auto-reap nuances, orphan adoption, child subreapers, host/namespace PID1, process/thread distinction, incident diagnosis and Staff-level assessment.  
**React Academy:** V0.9 continuous unabridged editorial reader, expandable Chapter C02 → Part 1.1.5 → section anchors, lifecycle/zombie/adoption/PID1/wait/evidence/assessment explorations, dark/light modes; previous Parts 1.1.1–1.1.4 preserved.  
**Actual Linux lab evidence:** [GitHub Actions run 44726126470](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44726126470) at `2026-11-20T11:16:45Z` on Linux 7.0.0-1020-azure, GCC 15.2, UID 1001. Modes A/B/C/D/E/F/H succeeded: owned child exit/reap, Z persists after SIGKILL attempt until wait, live orphan PPID changes to designated subreaper, two SIGCHLD notifications for three child exits, WNOWAIT retains status, three exited children differ from four native threads. All children reaped/joined.  
**Optional lab G:** **BLOCKED**: `unshare: write failed /proc/self/uid_map: Operation not permitted`. No runtime namespace-PID1 claim; PID namespace discussion is source-documented and conceptual.  
**Project-first decision:** no demonstrated PetClinic reaping defect and no justified code change. A container entrypoint line cannot prove live process behavior.  
**Remaining limitations:** no running PetClinic gateway, real JVM child process, container PID1 instance, actual namespace init teardown, OOM or production child leak. Human mastery unassessed.  
**Curriculum status:** Parts 1.1.1–1.1.5 authored/available; Parts 1.1.6–1.1.24 planned. Cluster 1.1 not complete.  
**Integration:** [PR #9](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/9) successfully squash-merged into `main` as commit `9fbf2351753fcc849e042e99872240dc90cc7d1d`.  
**Verified complete V0.9 quality gate:** [GitHub Actions run 44727848050](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44727848050) **success**: TypeScript/Vite build, lint, 8 unit test files (24 tests), previous Linux labs 1.1.1–1.1.4, Part 1.1.5 bounded lab A–F/H (G blocked as documented), standalone Java check and 19 desktop Chromium checks. Earlier candidate CI found C `-Werror` misleading indentation and an unused strict TypeScript variable; both were corrected and rerun before merge.  
**Evidence boundary:** none of the green tests certifies real PetClinic gateway child lifecycle, a successfully created PID namespace, production leak remediation or independent human mastery.  
**Next target:** Part 1.1.6 — systemd Supervision, Units and Restart Semantics.

---

# Course 3 checkpoint — Part 1.1.4 / Academy V0.8

**Date:** 2026-11-17. **Inherited academy SHA:** `97ba34404cef5bb970e01869f79b7024c2937cf2`. **PetClinic:** unchanged at `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`, source-inspected only.
**Authoritative roadmap and Cluster 1.1 blueprint:** unchanged; Part 1.1.4 is the exact lesson scope.
**Academy:** 29 numbered deep manuscript sections; expandable Chapter C02 → Part 1.1.4 → section navigation; continuous V0.5 editorial reader; new V0.8 signal lifecycle, targeting, shutdown, exit decoder, masking, evidence and adversarial components in both themes.
**Runtime evidence:** `evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md`. Disposable Linux 6.18.57/Debian 13/GCC 14.2.0 C/Python/PTy/shell signal and wait-status experiments executed on 2026-11-17; the lab does not prove PetClinic gateway shutdown.
**Source-grounded application:** Dockerfile uses direct exec-form Java ENTRYPOINT, POM Spring Boot 4.0.1 Java 17, gateway application starts via SpringApplication.run, gateway local application.yml does not set explicit graceful timeout. Framework defaults and effective external Config Server configuration require runtime verification.
**Project-first decision:** no PetClinic business/config change justified to teach foundational signal and exit semantics; safe isolated lab is more deterministic. Gateway shutdown/draining experiment deferred to later controlled runtime evolution.
**Remaining:** no actual PetClinic startup or in-flight HTTP drain; no OOM cause measurement, PID 1, D-state kill delay, or verified Spring shutdown hooks.
**Status:** Parts 1.1.1–1.1.4 authored/available; Parts 1.1.5–1.1.24 planned. Human mastery unassessed.
**Integration:** [PR #8](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/8) successfully squash-merged to `main` as commit `a36b81c9bc4a2026ed36364335fcec5ee73fe6c7`.  
**Verified quality gate:** [GitHub Actions run 44061451785](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44061451785) succeeded: TypeScript/Vite production build, lint, curriculum/unit checks, Parts 1.1.1–1.1.4 Linux labs, standalone Java step, and desktop Chromium smoke tests including sidebar/continuous reader, signal simulations, evidence, assessment, light/dark and earlier lesson regressions. A first candidate run found a missing `pthread_sigmask()` explanation in the manuscript; that omission was corrected and verified before merge.  
**Evidence boundary:** CI success does not establish actual PetClinic gateway shutdown, HTTP draining, OOM origin, production signal sender or independent human mastery.
**Next:** Part 1.1.5 — PID 1, zombies, orphans and child reaping.

---

# Course 3 checkpoint — Part 1.1.3 / Academy V0.7

**Date:** 2026-11-10.  
**Academy inherited SHA:** \`603bf6705c8c56e44debb8d81dc4efe66c99e758\`.  
**Authoritative roadmap and Cluster 1.1 blueprint:** unchanged.  
**PetClinic fork:** \`e8b747ab522721076cacb5cf688eb8a54ba8c5c9\`, inspected and unchanged.  
**Content:** 27 in-depth mechanism sections with continuous V0.5 editorial formatting, expandable part/section tree, task-state explorer, 500 ms illustrative CPU/wait timelines, simplified scheduling simulation, thread-state inspector, real evidence comparison and 8 adversarial cases.  
**Experiment source:** \`labs/1.1.3/task_states.c\`, \`labs/1.1.3/run-local.sh\`.  
**Actual local experimental evidence:** \`evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md\` (2026-11-10, Debian 13, Linux 6.18.57, GCC 14.2.0).  
**Project decision:** no artificial PetClinic business/controller modification; Linux kernel task-state behavior is more directly verifiable in the companion lab.  
**Remaining gaps:** no actual gateway startup, no D-state induction, no production scheduling policy trace, no request span evidence, no cgroup throttling measurement.  
**Status:** Parts 1.1.1–1.1.3 authored/available, Parts 1.1.4–1.1.24 planned. Human learner mastery unassessed.  
**Integration:** [PR #7](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/7) merged into `main` as squash commit `30dbf2b4d3f4d970dd79873150fa39ffd08a8548`.  
**Verified quality gate:** [GitHub Actions run 42884552386](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42884552386) succeeded: TypeScript/Vite production build, lint, unit/curriculum tests, Part 1.1.1 Linux exec lab, Part 1.1.2 native-thread identity lab, Part 1.1.3 bounded CPU/wait/latency lab, standalone Java step, and desktop Chromium browser checks. Earlier candidate runs failed on a text assertion and on browser tests assuming collapsed Chapter C02 was expanded; both were corrected before merge.  
**Evidence boundary:** successful CI does not imply actual PetClinic gateway runtime, a kernel D-state experiment, real HTTP p99, or independent human mastery.  
**Next scope:** Part 1.1.4 — Signals, termination and observable exit outcomes.

---

# Course 3 checkpoint — Part 1.1.2 / Academy V0.6

**Date:** 2026-11-10.  
**Authoritative master roadmap:** `docs/roadmap/MASTER_ROADMAP_V1.md` unchanged.  
**Cluster blueprint:** `docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md` unchanged.  
**Academy:** full 23-section Part 1.1.2 manuscript and interactive process/task identity explorer with existing V0.5 continuous editorial reading, light/dark themes, left-side navigation, actual lab source/evidence and diagnostic assessment.  
**Completed authored lessons:** Parts 1.1.1 and 1.1.2 available; later 22 parts planned. **Learner independent mastery:** not assessed.  
**PetClinic fork:** unchanged at `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`, source-inspected only; no application change justified.  
**Verified isolated Linux experiments:** GCC C fork/private values, process image exec same PID, pthread Linux TID/TGID, `ps -T`, procfs task enumeration, deterministic reparenting to a subreaper. Separate Java class compiled and observed on OpenJDK 21.  
**Blocked/deferred:** No actual PetClinic build/startup or Gateway thread profile; no forced PID reuse; no pidfd, clone3 or physical COW measurement.  
**Integration:** [PR #6](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/6) merged into `main` as squash commit `c341ffe9da3e2c5d5e8a1fb1b8dbc4c3a5f2b825`.  
**Verification:** [GitHub Actions run 42831734780](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42831734780) succeeded: TypeScript production build, lint, curriculum/unit tests, bounded Linux identity C lab, optional Java sample step and desktop Chromium smoke tests (both lessons, explorer, continuous reading and theme). Earlier candidate runs failed on outdated lesson progression and ambiguous browser selectors, which were fixed before merge.  
**Limit:** CI success does not establish PetClinic runtime readiness or learner mastery.  
**Next part:** **1.1.3 — Runnable, sleeping and blocked: CPU time versus latency**.

### Source and experiment provenance

- [Part 1.1.2 manuscript](../lessons/cluster-1-1/PART_1_1_2_PROCESS_IDENTITY_V1.md)
- [Part 1.1.2 evidence](../../evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md)
- [Bounded Linux companion lab](../../labs/1.1.2/run-local.sh)
- PetClinic base SHA exactly `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`. Engineering project untouched.
- `ps` and `/proc` observations are snapshots; section examples with other PIDs are illustrative, not live gateway data.

---

# Academy reading-design checkpoint V0.5 — editorial technical learning

**Date:** 2026-11-10. Improved readability of continuously rendered technical content without changing course scope. Shared Markdown presentation now distinguishes sections, paragraphs, technical notes, labs, code diagrams, lists, and tables through typography and semantic colors in both themes. The condensed definition paragraph in Part 1.1.1 was reformatted into five separate existing definitions; no conceptual content intentionally removed. All roadmap, blueprint, manuscript, experiments and sidebar navigation remain. PetClinic unchanged. [PR #5](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/5) merged into `main` as squash commit `98e79df3236e99134a48f691d50f2edd1ee06ed9`. [GitHub Actions run 42826416981](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42826416981) passed production build, lint, curriculum tests, isolated Linux lab and six desktop Chromium tests, including computed paragraph spacing, code/table/callout rendering and both dark/light screenshots.

---

# UI checkpoint V0.4 — expandable tree, continuous reading and theme

**Date:** 2026-11-10. The React academy has a left-sidebar Phase → Cluster → Chapter → Part → Lesson-section tree, full continuous Part 1.1.1 reading, continuous blueprint part specifications, persistent dark/light appearance and improved type hierarchy. No curriculum text has been removed and no additional lessons are claimed. PetClinic remains unchanged. [PR #4](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/4) merged into `main` (squash commit `9481ca2801a7f8861a74f99eeedb75e5b969a9e0`). [GitHub Actions run 42823800255](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42823800255) passed TypeScript/Vite production build, lint, curriculum tests, isolated Linux lab and desktop Chromium smoke checks for the sidebar hierarchy, continuous reading, and theme persistence. Dark and light screenshots are attached to that workflow run.

---

# Course 3 Progress Ledger — V0.3

**Date:** 2026-11-10.  
**Academy:** Part 1.1.1 learning manuscript and interactive React release V0.3.  
**Master scope:** `docs/roadmap/MASTER_ROADMAP_V1.md` unchanged.  
**Blueprint:** `docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md` unchanged; 7 chapters, 24 scoped parts.  
**Lesson 1.1.1:** Authored and available; standalone Linux execution tests recorded. **Independent learner mastery not certified.**  
**Other 23 parts:** Planned; no manuscripts or labs claimed.  
**PetClinic:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9` unchanged; no build or runtime verification.  
**Next target:** `1.1.2 — Process identity, ancestry, fork/exec and thread ownership`.

## Work completed

- [x] Read authoritative roadmap, blueprint, execution contract, audit, project evolution and progress.
- [x] Inspect PetClinic fork main and source configuration at pinned baseline.
- [x] Decide no artificial PetClinic modification needed for kernel image-launching concept; preserve PetClinic SHA.
- [x] Execute controlled Linux lab (GCC, ELF metadata, same-PID exec, procfs inspection, EACCES/ENOENT/ENOEXEC) in isolated Debian 13 container.
- [x] Store real evidence separately from illustrative traces; strace not installed.
- [x] Author full mechanism-level lesson with failure diagnoses, PetClinic boundary, safe labs and Senior/Staff oral challenges.
- [x] Integrate structured diagrams, stage selection, shell-versus-exec paths, interactive quizzes and full manuscript source into React.
- [x] [PR #3](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/3) merged to main as squash commit `13bfa1233b9ecd521faa0def44242f81aa26f6cb`.
- [x] [GitHub Actions 42820430944](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42820430944) passed TypeScript/Vite production build, lint, curriculum/unit tests, bounded Linux exec lab and desktop Chromium smoke.
- [ ] Run strace on an owned Linux VM and complete PetClinic gateway baseline (not executed).

## Status taxonomy

- Source-inspected PetClinic: yes, unchanged.
- Linux toy experiment runtime-verified: yes, controlled sample with environment and output recorded.
- PetClinic runtime-verified: **no**.
- React app build/browser verified: see linked CI run after branch integration.
- Learner mastery: **unassessed**.

## Phase 0 / V0.2 provenance

- [Phase 0 PR #1](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/1)
- [Cluster 1.1 blueprint PR #2](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/2)
- [V0.2 CI run 42815069629](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42815069629)

Do not claim that a successful React test runs Linux or PetClinic. The next part begins from the latest academy checkpoint and unchanged PetClinic baseline.
