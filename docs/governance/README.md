# Long-term continuity governance V2

The [current-state recovery entry](CURRENT_STATE.md) is the primary start for a fresh AI session. It references current progress, source, roadmap and evidence. The [lesson provenance index](LESSON_PROVENANCE.json) is *historical metadata*, not a second authored-status registry or runtime proof.

## Rules

- Curriculum authority: roadmap and blueprint. Present implementation: source and live Git SHA. Verified outcomes: executed lab and CI evidence. Durable boundaries: execution contract and accepted architectural decisions.
- Do not fabricate architectural decision rationale. Add a numbered ADR in `docs/architecture/decisions/` only when a material decision actually changes an established rule; reference supporting source, alternatives, consequences and replacement decisions. Existing two-repository separation stays owned by the execution contract rather than duplicated as a new ADR.
- At lesson start, read CURRENT_STATE, live main SHA, progress ledger, exact blueprint and affected source, then immediate predecessor and evidence. Expand older checkpoints only if needed.
- At completion, run tests; pre-merge validate provenance and CI; post-merge record actual final SHAs in a new ledger checkpoint. Do not precommit the future merge SHA.
- Claims: verified, documented but unverified, inferred, unknown, contradictory, future scope. Execution evidence: source-inspected, build-verified, runtime-verified, blocked. A React simulation or Linux toy lab is not PetClinic runtime evidence.

## CI coverage and limits

`src/governanceContinuity.test.ts` statically verifies historical provenance paths, prerequisite IDs/cycles, exact alignment with the canonical lesson registry, authored blueprint status, and explicit separation of PetClinic runtime from Linux labs. It **does not** verify external CI statuses, human mastery, semantic accuracy or future runtime claims.

When adding Part 1.1.6, extend the canonical registry first, its implementation and evidence, then provenance and tests. Scope is determined by the actual blueprint, never by this index.
