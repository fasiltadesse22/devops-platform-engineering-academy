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
