# Current state and session recovery — DevOps Academy

> Current-state **navigation**, not an independent progress authority. Resolve the live `main` commit when a session begins. Historical source snapshots and original roadmap statuses must not be mistaken for current completion.

## Startup reading order

1. Read the latest `main` SHAs of [Academy](https://github.com/fasiltadesse22/devops-platform-engineering-academy) and [PetClinic](https://github.com/fasiltadesse22/spring-petclinic-microservices).
2. Read [PROGRESS_LEDGER](../progress/PROGRESS_LEDGER.md) **from the top** for present authored progress, the latest merges and the next planned part.
3. Read [master roadmap](../roadmap/MASTER_ROADMAP_V1.md) for curriculum authority and [Cluster 1.1 blueprint](../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md) for precise part scope. Their Phase 0/zero-authored language describes the original planning point, not present progress.
4. Read [dual-repository execution contract](../contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md) and the relevant immediate predecessor checkpoint.
5. Inspect `src/lessonRegistry.ts`, affected `src/components`, lesson manuscript, labs, evidence, tests, and PetClinic current source/CI before proposing a change. Expand older history only for a concrete dependency or contradiction.

## Authority boundaries

| Question | Authority |
| --- | --- |
| What should be taught? | Master roadmap and scoped cluster blueprint |
| Which parts are currently authored? | Live typed `src/lessonRegistry.ts` checked against blueprint data, tests, and progress ledger |
| What was implemented? | Current source, configuration, exact commits |
| What was actually executed? | Recorded lab/CI evidence, independently verified when accessible |
| Why was an architectural boundary chosen? | Execution contract and accepted ADR (if one exists) |
| What was true historically? | Dated checkpoints and immutable source references |

Implementation source existence is not runtime verification. A passed test cannot establish independent learner mastery.

## Current checkpoint (historical observation — recheck each session)

At the 2026-11-20 stabilization checkpoint: five authored parts (1.1.1–1.1.5), Academy V0.9, next planned part **1.1.6 — systemd Supervision, Units and Restart Semantics**. Latest Academy stabilization [PR #10](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/10) preserved manuscripts and introduced the typed registry, lazy loading and lockfile-based CI; PetClinic [PR #1](https://github.com/fasiltadesse22/spring-petclinic-microservices/pull/1) provided an independently verified bounded JVM smoke. Consult [PetClinic stabilization evidence](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/main/docs/stabilization/STABILIZATION_EVIDENCE_V1.md): it does **not** establish systemd, container PID1, production request draining or Kubernetes behavior. Parts 1.1.1–1.1.5 originally observed PetClinic source without starting it; later JVM stabilization must not be attributed retroactively to those labs.

## Lesson provenance and architectural rules

- `src/lessonRegistry.ts` remains the **single** authored-status and React/navigation authority.
- [LESSON_PROVENANCE.json](LESSON_PROVENANCE.json) indexes *historical* evidence per authored part; it must not control UI or imply learner mastery. Validate against registry by unit test.
- [Execution contract](../contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md) owns persistent boundaries: separate repos, small safe labs, no unnecessary domain changes, claims classified by actual evidence. Add an ADR only for an important new decision not already governed by that contract.
- Never infer an event's success from a link alone; verify CI outcome or explicitly mark documented/unverified.

## Mandatory pre-implementation scope report

Record both fresh main SHAs, target part and exact blueprint section, prerequisite lesson, current runtime capabilities vs unverified claims, affected repository(s), decisions/invariants, specific tests and safety constraints, exclusions, and unresolved uncertainty. Do not code against a contradiction.

## End-of-lesson two-stage freeze

**Pre-merge:** verify registry/manuscript/provenance coherence, labs and tests; record source/evidence classification and limitations, prepare own-repository PRs.

**Post-merge:** check each actual merge and `main` SHA, append a *new* dated top checkpoint to the progress ledger, reconcile provenance with immutable commits and PR evidence. Do not require a future merge SHA in pre-merge CI or rewrite an earlier historical observation as if it had occurred then.

## Evidence vocabulary

Claims: verified / documented but unverified / inferred / contradictory / unknown / future scope. Execution: source-inspected / build-verified / runtime-verified / blocked. Keep React simulation, disposable Linux lab, PetClinic JVM smoke, container deployment and human mastery separate.
