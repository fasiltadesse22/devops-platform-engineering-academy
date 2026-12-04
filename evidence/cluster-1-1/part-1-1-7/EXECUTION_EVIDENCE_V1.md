# Part 1.1.7 — runtime evidence authority

**Baseline:** Academy `4e808f15bee599a642ecfa512a7446cf801716da`; PetClinic `2135a56aae986e292dd91761ff4a2ad549447354`.

The default `labs/1.1.7/run-local.sh` runs an unprivileged localhost toy HTTP server on an ephemeral port and verifies: (A) PID alive while readiness is 503 followed by readiness 200 without PID replacement; (B) external-dependency simulation makes readiness and transactions fail while liveness and PID persist; (C) one admitted in-flight transaction completes during a bounded drain while a new one is denied.

**Execution status before independent GitHub Actions verification:** planned / testable, not yet claimed successful. Replace this line only with a dated, independently verified CI run and exact relevant output. Live PetClinic restart/shutdown experiment: **NOT EXECUTED**. Real systemd user manager experiment from 1.1.6: still **BLOCKED**. Existing 2026-11-20 PetClinic JVM Gateway→Customers smoke: historical separate result, not this lesson's runtime evidence.

## Reproduce

```bash
bash labs/1.1.7/run-local.sh
```

**Safety:** local Python standard library only; no sudo, no Docker, no cloud, no kill by pattern; the parent owns the child PID and sends TERM only to that child, then a bounded hard stop if needed. No customer data. Teardown is mandatory even on test failure.

**Interpretation:** A toy server's readiness and drain test proves the mechanism **in the toy environment only**; it does not prove the inherited Java/Spring Gateway, Eureka or Config Server behave identically, nor a particular production load-balancer removal latency. A synthetic browser timeline is illustrative, not measured data.

## Verified CI checkpoint — 2026-12-04

**Source:** [Academy PR #13](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/13) successfully squash-merged as `2f084848f2cf52c2a356534e813c0380bd3f314c`.

**Verified exact PR head:** `15988cf23a3da64922d8d181d9f51b9da935d9c0`, [successful GitHub Actions run 47278390755](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/47278390755).

- Clean dependency installation, TypeScript/Vite production build, ESLint and all existing Linux laboratory regression gates succeeded.
- Vitest: **30/30 tests, 10 test files passed**; canonical lesson registry now contains seven authored parts.
- New `labs/1.1.7/run-local.sh`: **3/3 real localhost HTTP integration scenarios passed**, including observed `DEPENDENCY_DOWN_PID_ALIVE`, `DRAIN_REJECTS_NEW_AND_FINISHES_EXISTING`, and `PID_ALIVE_UNREADY_THEN_READY`.
- Desktop Chromium: **22/22 browser tests passed** (1.7m), including the new continuous manuscript, readiness timeline, drain model, evidence and diagnosis modes, and prior-part regressions.

**The actual runtime observation scope is only an ephemeral Python HTTP server** on loopback, with an owned process and bounded cleanup; it does not establish PetClinic JVM liveness/readiness or successful in-flight Spring Boot request drain. Real PetClinic restart/shutdown and the previously blocked systemd user-manager experiment remain unverified. The browser timeline and drain story remain intentionally illustrative.

**Post-merge note:** The CI result above certifies the feature-branch head; later evidence/provenance/ledger documentation commits require their own main-branch CI check. No earlier evidence was rewritten into a fabricated observation.
