# Part 1.1.6 — systemd supervision evidence and limitations

**Observation date:** 2026-11-21. **Scope:** lesson-authoring checkpoint, not PetClinic deployment.

## Evidence classification

| Claim | Status | Support |
|---|---|---|
| Exact systemd service semantics | Source-documented / version-dependent | Blueprint, manuscript and local manual references |
| Disposable worker exit behavior | Testable offline; CI results must be checked | `labs/1.1.6/test_systemd_lab.py` |
| systemd unit runtime restart and rate limit | **BLOCKED / NOT YET EXECUTED** | `RUN_SYSTEMD_LAB=1` requires isolated Linux VM with user systemd manager |
| Effective manager property and journal snapshots | **BLOCKED / NOT YET CAPTURED** | Optional `run-local.sh` captures only if runtime preflight passes |
| PetClinic systemd supervision | **NOT IMPLEMENTED / NOT VERIFIED** | PetClinic source remained unchanged |
| Existing PetClinic bounded JVM Gateway→Customers smoke | Previously runtime-verified; separate context | [PetClinic stabilization evidence](https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/2135a56aae986e292dd91761ff4a2ad549447354/docs/stabilization/STABILIZATION_EVIDENCE_V1.md) |

## Reproduction

```bash
bash labs/1.1.6/run-local.sh
# Only on a disposable Linux VM with a functioning user systemd manager:
RUN_SYSTEMD_LAB=1 bash labs/1.1.6/run-local.sh
```

The default command runs Python's deterministic offline tests and **explicitly reports the live systemd part as blocked**. Offline pass is not evidence of real manager behavior. The opt-in runner uses only a uniquely named `systemctl --user` transient service, restart limit, five-second observation window, own temporary file, explicit user-unit stop and reset, and a cleanup trap. No `sudo`, system-wide stop, shared JVM, or Docker operation is performed.

## Prediction versus observation

**Predicted:** For exit code 7 and `Restart=on-failure`, a functioning manager may restart a unit, subject to StartLimit settings and version-specific accounting. Capture journal and invocation marker before asserting a precise count.

**Observed:** No manager-owned restart output has been submitted in this checkpoint. The automated CI may verify helper exit statuses and file invariants; inspect its GitHub Actions status before claiming those tests passed.

**Limitations:** The default CI runner may have `systemd` packages but no accessible user manager. A successful shell/Python test neither proves `systemctl` process transitions nor proves PetClinic JVM readiness. Part 1.1.7 is responsible for the later readiness and graceful shutdown contract.

## Verified post-implementation CI checkpoint — 2026-11-21

**Academy PR:** [#12](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/12), verified squash merge `db3026f2428319fad4aafa85e88dbb9b64c684e9`.

**Exact successful feature-branch quality gate:** [GitHub Actions run 44912415763](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/44912415763), commit `53289fe21fb733a889d4d6d59b09f0defb1e9737`:

- Clean `npm ci`, TypeScript/Vite production build, lint — success.
- Vitest: **30/30 tests in 10 files** passed, including canonical six-lesson registry, provenance, blueprint, prerequisite and source-link checks.
- Previous bounded Linux labs 1.1.1–1.1.5 and Java sample — success; optional namespace G remains historically blocked in its own record.
- Part 1.1.6 default `bash labs/1.1.6/run-local.sh`: Python helper and runner-safety tests passed. **The runner explicitly printed BLOCKED (not executed) for live systemd user-manager restart**, which was not opted in on GitHub Actions.
- Desktop Chromium **21/21 tests passed**, including complete Part 1.1.6 reading, left-section navigation, dependency graph, restart-policy simulation, evidence viewer, incident assessment, and previous lesson regressions.
- Screenshots were uploaded as the CI `academy-desktop-themes` artifact.

**Scope of proof:** offline helper behavior, correct registration/rendering and interaction behavior are verified; systemd manager restart, exact `NRestarts`/`Result`, user-manager journal evidence, actual PetClinic systemd service behavior and HTTP readiness under restart remain **BLOCKED / UNVERIFIED**. A browser simulation is not a live unit restart.
