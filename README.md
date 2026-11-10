# Production DevOps, Cloud & Platform Engineering Academy

React + TypeScript interactive learning academy (V0.6) for comprehensive Linux, infrastructure networking, Docker, Kubernetes, AWS/EKS, Terraform, GitOps, SRE, security and platform engineering.

**Academy:** https://github.com/fasiltadesse22/devops-platform-engineering-academy  
**Cumulative project:** https://github.com/fasiltadesse22/spring-petclinic-microservices  
**Pinned initial project commit:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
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

## Documentation

- [Authoritative roadmap](docs/roadmap/MASTER_ROADMAP_V1.md)
- [Part 1.1.1 full manuscript](docs/lessons/cluster-1-1/PART_1_1_1_LINUX_EXECUTION_V1.md), [Linux execution evidence](evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md) and [reproducible C lab](labs/1.1.1/run-local.sh)
- [Cluster 1.1 complete chapter-and-part blueprint](docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) (7 chapters, 24 planned parts; all full content also available in React)
- [Mandatory coverage matrix](docs/roadmap/COVERAGE_TRACEABILITY_MATRIX_V1.md)
- [PetClinic evolution map](docs/roadmap/PROJECT_EVOLUTION_MAP_V1.md)
- [PetClinic read-only baseline audit](docs/audits/PETCLINIC_BASELINE_AUDIT_V1.md)
- [Dual-repository execution contract](docs/contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md)
- [Progress ledger](docs/progress/PROGRESS_LEDGER.md)

**Learning status:** V0.4 retains the complete Cluster 1.1 blueprint and the first fully authored lesson (Part 1.1.1). The isolated C lab was executed; the PetClinic application was not run and learner mastery is not certified. Existing PetClinic operational assets are not treated as mastered or successfully deployed. React academy and PetClinic remain separate repositories.

**UX:** V0.6 retains the expandable sidebar and uninterrupted manuscripts, adding an editorial reading style: numbered section openers, roomier paragraphs, semantic key-fact callouts, readable lists, formatted code/diagram panels with copy controls, improved tables, and consistent light/dark typography. The authored technical content and evidence remain intact.

**Scope:** Academy focuses on desktop browser reading. No mobile test gate is required for the Phase 0 release. All dynamic lesson pages in future must cite actual experiment commits, rather than inventing results.

## Part 1.1.2 — Linux task identity (Academy V0.6)

- [Complete 23-section technical manuscript](docs/lessons/cluster-1-1/PART_1_1_2_PROCESS_IDENTITY_V1.md)
- [Actual bounded process/thread laboratory evidence](evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md)
- [Reproducible Linux C lab](labs/1.1.2/run-local.sh), [C source](labs/1.1.2/identity.c) and [separate Java sample](labs/1.1.2/JavaThreadIdentity.java)
- Read in the existing sidebar under **Cluster 1.1 → C01 → Part 1.1.2**; all sections use the V0.5 continuous editorial renderer and light/dark themes.
- Linux C experiments verified in an isolated container; Java sample independently observed on OpenJDK 21. **No actual PetClinic gateway started and no user mastery is claimed.**
