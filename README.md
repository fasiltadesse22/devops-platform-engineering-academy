# Production DevOps, Cloud & Platform Engineering Academy

React + TypeScript interactive learning academy (V0.12) for comprehensive Linux, infrastructure networking, Docker, Kubernetes, AWS/EKS, Terraform, GitOps, SRE, security and platform engineering.

**Academy:** https://github.com/fasiltadesse22/devops-platform-engineering-academy  
**Cumulative project:** https://github.com/fasiltadesse22/spring-petclinic-microservices  
**Pinned initial project commit:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm ci
npm run dev
```

Open **http://localhost:5173/** on desktop. The left sidebar now has an **expandable Phase → Cluster → Chapter → Part → Section tree**. Selecting a section scrolls the continuously rendered lesson without swapping sections. The top-bar toggle offers persistent dark and light themes. All roadmap, blueprint, labs, reference resources, and interactive learning remain available.

```bash
npm run build
npm run lint
npm test
npm run test:e2e  # requires installed Google Chrome
npm run preview
```

If the first page looks blank, check browser devtools console and the Vite terminal. Verify `index.html` loads `/src/main.tsx`, the dev server is running and JSON/Markdown imports resolve.

## Continuity for new AI sessions

Start with [current state and governance](docs/governance/CURRENT_STATE.md), then read the current progress ledger, authoritative target blueprint and execution contract. The [historical lesson provenance index](docs/governance/LESSON_PROVENANCE.json) is validated against the canonical React registry, not a second source of authored status. Original Phase 0 and blueprint zero-authored language is historical, not a current completion claim. PetClinic has [later bounded JVM stabilization evidence](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/main/docs/stabilization/STABILIZATION_EVIDENCE_V1.md), which must not be attributed retroactively to earlier lessons.

## Documentation

- [Authoritative roadmap](docs/roadmap/MASTER_ROADMAP_V1.md)
- [Part 1.1.1 full manuscript](docs/lessons/cluster-1-1/PART_1_1_1_LINUX_EXECUTION_V1.md), [Linux execution evidence](evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md) and [reproducible C lab](labs/1.1.1/run-local.sh)
- [Cluster 1.1 complete chapter-and-part blueprint](docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) (7 chapters, 24 scoped parts; eight authored lessons, sixteen planned; all authored content available in React)
- [Mandatory coverage matrix](docs/roadmap/COVERAGE_TRACEABILITY_MATRIX_V1.md)
- [PetClinic evolution map](docs/roadmap/PROJECT_EVOLUTION_MAP_V1.md)
- [PetClinic read-only baseline audit](docs/audits/PETCLINIC_BASELINE_AUDIT_V1.md)
- [Dual-repository execution contract](docs/contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md)
- [Progress ledger](docs/progress/PROGRESS_LEDGER.md)

**Learning status:** V0.12 retains the Cluster 1.1 blueprint and eight authored lessons (Parts 1.1.1–1.1.8). The Part 1.1.8 disposable Linux FD lab is independently verified when the corresponding CI evidence is recorded; PetClinic was not run for this part and learner mastery is unassessed. Existing PetClinic operational assets are not treated as mastered or successfully deployed. React academy and PetClinic remain separate repositories.

**UX:** V0.12 retains the expandable sidebar and uninterrupted manuscripts, adding an editorial reading style: numbered section openers, roomier paragraphs, semantic key-fact callouts, readable lists, formatted code/diagram panels with copy controls, improved tables, and consistent light/dark typography. The authored technical content and evidence remain intact.

**Scope:** Academy focuses on desktop browser reading. No mobile test gate is required for the Phase 0 release. All dynamic lesson pages in future must cite actual experiment commits, rather than inventing results.

## Part 1.1.8 — File descriptors, shared open files, pipes and sockets (Academy V0.12)

- [Complete 29-section first-principles manuscript](docs/lessons/cluster-1-1/PART_1_1_8_FD_OWNERSHIP_V1.md) and [bounded Linux procfs laboratory](labs/1.1.8/run-local.sh) with [evidence classification](evidence/cluster-1-1/part-1-1-8/EXECUTION_EVIDENCE_V1.md).
- Lab probes per-process FD tables, alias sharing via dup and fork, CLOEXEC across exec, pipe lifetime, accepted socket identity, fdinfo and optional PID-scoped lsof.
- React Academy adds continuous reading, dynamic descriptor graph, fork/exec explorer, pipe/socket models, source/evidence view and Senior/Staff diagnostic assessment.
- Controlled rebuilding strategy C: an isolated kernel-ownership experiment is appropriate; no PetClinic Java/Docker/Compose replacement or domain change. FD exhaustion and deeper TCP are future parts.

## Part 1.1.2 — Linux task identity (Academy V0.9)

- [Complete 23-section technical manuscript](docs/lessons/cluster-1-1/PART_1_1_2_PROCESS_IDENTITY_V1.md)
- [Actual bounded process/thread laboratory evidence](evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md)
- [Reproducible Linux C lab](labs/1.1.2/run-local.sh), [C source](labs/1.1.2/identity.c) and [separate Java sample](labs/1.1.2/JavaThreadIdentity.java)
- Read in the existing sidebar under **Cluster 1.1 → C01 → Part 1.1.2**; all sections use the V0.5 continuous editorial renderer and light/dark themes.
- Linux C experiments verified in an isolated container; Java sample independently observed on OpenJDK 21. **No actual PetClinic gateway started and no user mastery is claimed.**


## Part 1.1.3 — Linux task states, CPU time and latency (Academy V0.9)

- [Complete, unabridged 27-section manuscript](docs/lessons/cluster-1-1/PART_1_1_3_TASK_STATES_CPU_LATENCY_V1.md)
- [Real bounded Linux evidence](evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md), [C companion source](labs/1.1.3/task_states.c) and [safe runner](labs/1.1.3/run-local.sh)
- Interactive Linux task-state transitions, CPU-vs-wall timeline, educational scheduling/queue explorer, actual task-state comparison, diagnostic evidence workbench and adversarial assessment.
- All 28 reading segments (orientation plus 27 numbered sections) appear in the existing left sidebar, with continuous editorial reading and light/dark themes. The entire source is preserved.
- Verified on a disposable Debian 13/Linux 6.18.57 container: CPU work, timer sleep, pipe event wait, two CPU-contending pinned children, different native thread states and equal-duration/unequal-CPU analogues.
- **Not PetClinic runtime evidence:** gateway not started; no request traces, cgroup throttling, deliberate D-state hang, or real service p99. No learner mastery certificate.


## Part 1.1.4 — Signals, termination and observable exit outcomes (Academy V0.9)

- [Complete 29-section full-depth manuscript](docs/lessons/cluster-1-1/PART_1_1_4_SIGNALS_TERMINATION_V1.md).
- [Actual bounded signal laboratory evidence](evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md) and [C/Python/PTY/shell source](labs/1.1.4/).
- Real isolated Linux verification: default/handled SIGTERM, explicit SIGINT and terminal-generated Ctrl-C in private PTY, grace deadline escalation, blocked and thread-directed signal acceptance, EINTR/SA_RESTART, exit-status macros, stopped/resumed child, shell wrappers versus exec.
- React visual learning: signal lifecycle and disposition, process/thread/group targeting, shutdown timeline, exit decoder including competing 137 causes, pending-mask model, source/evidence inspector and Senior/Staff scenarios.
- Existing V0.5 editorial continuous reader and expandable C02 chapter/part/section navigation; consistent light/dark themes.
- **PetClinic:** unchanged and source-inspected only; Dockerfile exec-form Java entrypoint documented, *not* runtime shutdown-verified. No unbounded process-group signals, D-state hangs, gateway measurements or certification of learner mastery.


## Part 1.1.5 — PID 1, zombies, orphans and child reaping (Academy V0.9)

- [Complete 34-section full-depth manuscript](docs/lessons/cluster-1-1/PART_1_1_5_PID1_ZOMBIES_ORPHANS_V1.md), directly integrated into the continuous editorial React reader.
- [Actual Linux laboratory evidence](evidence/cluster-1-1/part-1-1-5/EXECUTION_EVIDENCE_V1.md); [bounded C source and optional namespace probe](labs/1.1.5/).
- Verified on GitHub Actions Linux 7.0.0-1020-azure: normal wait/reap, temporary zombie and attempted SIGKILL, living orphan and subreaper adoption, SIGCHLD coalescing, WNOWAIT, zombie-versus-thread counts; all controlled children collected. **Namespace probe G BLOCKED** due uid_map permission denial.
- Interactive lifecycle explorer, zombie/reaping simulator, orphan and child subreaper adoption, source-documented PID namespace model, wait-state workbench, source/evidence inspector and Senior/Staff diagnostic assessment.
- Chapter C02 → Part 1.1.5 → individual sections in expandable sidebar; light/dark modes; existing lesson regressions and user-facing editorial style preserved.
- **No PetClinic modification or runtime claim.** A source-inspected Dockerfile and Linux toy labs are not proof of actual JVM subprocess or container PID1 behavior. Authored ≠ mastered.


## Part 1.1.7 — Startup readiness and shutdown contracts (Academy V0.11)

- [Complete deep manuscript](docs/lessons/cluster-1-1/PART_1_1_7_READINESS_SHUTDOWN_V1.md) includes boot/ready distinction, HTTP transactions, retry budgets, graceful drain, failure investigations, and PetClinic topology.
- [Bounded localhost lab](labs/1.1.7/run-local.sh) demonstrates process alive while unready, dependency loss without process death, and new admission rejection while an already-admitted transaction completes. [Evidence classification](evidence/cluster-1-1/part-1-1-7/EXECUTION_EVIDENCE_V1.md).
- React Academy includes continuous lesson navigation, startup-stage timeline, shutdown state machine, source/evidence panel, and Staff-level incident assessment.
- No PetClinic runtime modification; actual Gateway drain and restart semantics still require isolated JVM evidence.

## Part 1.1.6 — systemd supervision (Academy V0.10)

- [Complete mechanism-level manuscript](docs/lessons/cluster-1-1/PART_1_1_6_SYSTEMD_SUPERVISION_V1.md), [bounded opt-in systemd lab](labs/1.1.6/run-local.sh), and [honest evidence ledger](evidence/cluster-1-1/part-1-1-6/EXECUTION_EVIDENCE_V1.md).
- Interactive dependency graph, restart budget model, evidence viewer, incident assessment and continuous manuscript reader in Chapter C02.
- Live user-systemd service tests remain **blocked/not executed** unless independently run on a Linux VM with the appropriate user manager. The default offline test is not evidence of a manager restart. No PetClinic changes.

## V0.9 stabilization (historical; no additional authored lesson)

The typed lesson registry drives authored status, navigation and lazy loading for Parts 1.1.1–1.1.5. Canonical manuscripts and Linux evidence are preserved. Source-relative manuscript/evidence links resolve against their tracked repository source path. The application distinguishes five authored lessons from unassessed learner mastery. Use Node.js 22 and npm ci from the committed package-lock.json. Desktop Chromium and existing interactive textbook behavior remain the verification target. The independent PetClinic fork has its own process-safety and Maven baseline verification; neither means that real gateway traffic was executed.
