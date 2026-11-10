# Dual-Repository Execution Contract V1

## Scope and authorities

- **Academy authority:** `fasiltadesse22/devops-platform-engineering-academy`; roadmap `docs/roadmap/MASTER_ROADMAP_V1.md`, coverage matrix, blueprints, lesson source, React UI.
- **Engineering evidence authority:** `fasiltadesse22/spring-petclinic-microservices`; baseline `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`, actual changes, CI, commands, experiment artifacts, architecture decisions.
- **Original upstream:** `spring-petclinic/spring-petclinic-microservices`; do not submit training modifications upstream.
- **External configuration dependency:** `spring-petclinic/spring-petclinic-microservices-config`, separately pin immutable commit before runtime baselining.
- **Course boundaries:** Course 1 Java/Spring implementation, Course 2 distributed correctness and architecture, Course 3 Linux/networking/container/cloud/platform engineering. Course 3 must not wait for Course 2.

## Ordered lifecycle for *each* cluster and part

1. Read current academy roadmap, latest cluster blueprint and progress ledger.
2. Inspect inherited PetClinic checkpoint, Git SHA, deployment topology, configuration and known limitations.
3. Define learning question, causal mechanism, prerequisites, hypothesis, negative test, alternatives and measurable acceptance.
4. Identify minimal justified changes to PetClinic, companion lab or isolated infrastructure sandbox; no unnecessary business-domain modifications.
5. Create an explicit feature branch, write code/config/tests, run appropriate builds and failure experiments.
6. Record command, environment, timestamp, exit code, observed telemetry, safety/cost and rollback behavior. Mark **proposed**, **source-inspected**, **build-verified**, **runtime-verified** or **blocked**.
7. Resolve important failures or document blocked verification and risks. Freeze SHA and artifacts without rewriting previous checkpoints.
8. Write *complete* deep-learning manuscript and derive React visual/interactive content from verified findings. Keep conceptual models separate from claims about execution.
9. Implement UI navigation, visuals, exercises, evidence links, practical commands, comprehension checks and mastery rubrics in academy.
10. Verify documentation links, TypeScript build, view rendering and desktop navigation. Do not substitute optional mobile tests for desktop validation.
11. Commit academy checkpoint on its own branch, link exact PetClinic commit/PR, update progress and traceability. PR/merge statuses must be factual.
12. Announce the exact next lesson query and inherited SHA dependencies.

**Causal order:** Project change → verification/checkpoint → documentation/interactive learning. Exception: a conceptual prerequisite lab may have no PetClinic modification; record why.

## Git policy

- Branches: `phase-<p>-cluster-<c>-part-<n>-<topic>` or `phase-0-roadmap-academy-v0.1`; avoid destructive rebase or history rewrite.
- Commit messages: `feat(scope): ...`, `docs(scope): ...`, `test(scope): ...`; clearly distinguish academy docs from PetClinic infrastructure.
- Pin upstream baseline and exact source hashes. Cross-link a lesson to the implementing commit/PR and experiment evidence; do not refer to a moving `main` branch as a proof.
- Do not use a future desired-state YAML as evidence of a successful deployment. Prefer GitHub PR review before merging. If integration is blocked, preserve the successful branch and report.
- Keep licenses, attribution and provenance. Never publish keys, personal data, cloud account identifiers, private URLs or unredacted captures.
- A lesson is **complete** only when its chapter and interactive content exist, exercised portions are verified, and acceptance/mastery evidence is linked. A roadmap cluster listing is never "complete" learning.

## Safety and operational budget

- AWS, EKS, RDS, NAT gateways, public ingress, observability storage and optional GenAI calls can incur charges. Require explicit budget, isolation, ownership tags, lifecycle/teardown plan and approval before provisioning.
- Start with ephemeral local experiments. Use OIDC/roles, least privilege and scoped secrets rather than personal access keys. Never simulate success with invented timestamps or screenshots.
- Preserve reversibility: Terraform plan review, Helm/Argo diff, backups before destructive state changes, clean rollback and tested recovery.
- Desktop browser is the main UX target. Verify desktop navigation, production build and nonblank root; optional mobile visual tests must not block a verified desktop delivery.

## Evidence taxonomy

| State | Meaning |
|---|---|
| Planned | Design and expected results only |
| Source-inspected | Exact file/commit observed, not executed |
| Build-verified | Real build/test process completed, output recorded |
| Runtime-verified | Executed workload, endpoint, probe or failure experiment observed |
| Blocked | Environment/tool limitation recorded and future verification assigned |

Never infer higher status from a lower status. For failed verification, record error and limits rather than conceal it.

## React learning experience

Long-form technical content may be extensive, but it must remain navigable and readable; visuals illustrate, not replace, mechanism detail. Chapters and parts derive from cluster blueprints, with concept maps, packet paths, object relationships, predictions/observations, fault experiments and questions. Controls must function and refer to actual learning material; distinguish "planned" from "available". No fabricated progress. If progress is local-only, label it browser-local and do not imply cross-device synchronization.

## Phase 0 limits

In Phase 0 PetClinic is **read only**. Only academy receives roadmap/audit/contract/UI. No Chapter/Part 1.1 content, cloud resources, PetClinic deployment, or production claims. This contract governs future work but does not imply those steps were performed already.
