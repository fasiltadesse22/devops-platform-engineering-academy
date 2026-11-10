# Production DevOps, Cloud & Platform Engineering Academy

React + TypeScript interactive learning academy (V0.2) for comprehensive Linux, infrastructure networking, Docker, Kubernetes, AWS/EKS, Terraform, GitOps, SRE, security and platform engineering.

**Academy:** https://github.com/fasiltadesse22/devops-platform-engineering-academy  
**Cumulative project:** https://github.com/fasiltadesse22/spring-petclinic-microservices  
**Pinned initial project commit:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
```

Open **http://localhost:5173/** in a desktop browser. It contains the full master roadmap, searchable phase/cluster explorer, prerequisites, Cluster 1.1 blueprint interactive explorer, PetClinic evolution and evidence/source links.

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
- [Cluster 1.1 complete chapter-and-part blueprint](docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) (7 chapters, 24 planned parts; all full content also available in React)
- [Mandatory coverage matrix](docs/roadmap/COVERAGE_TRACEABILITY_MATRIX_V1.md)
- [PetClinic evolution map](docs/roadmap/PROJECT_EVOLUTION_MAP_V1.md)
- [PetClinic read-only baseline audit](docs/audits/PETCLINIC_BASELINE_AUDIT_V1.md)
- [Dual-repository execution contract](docs/contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md)
- [Progress ledger](docs/progress/PROGRESS_LEDGER.md)

**Learning status:** V0.2 contains the complete Cluster 1.1 blueprint; no individual cluster lesson has been authored or completed. Existing PetClinic operational assets are not treated as mastered or successfully deployed. React academy and PetClinic remain separate repositories.

**Scope:** Academy focuses on desktop browser reading. No mobile test gate is required for the Phase 0 release. All dynamic lesson pages in future must cite actual experiment commits, rather than inventing results.
