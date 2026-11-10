# PetClinic Cumulative Project Evolution Map V1

**Baseline:** `fasiltadesse22/spring-petclinic-microservices@e8b747ab522721076cacb5cf688eb8a54ba8c5c9`. **Status:** source inspected; build and runtime verification outstanding.

## State transition map

| Phase | Current baseline reality | Proposed evolution (not yet implemented) | Acceptance evidence |
|---|---|---|---|
| 1 Linux/networking | Spring services + README startup commands; no captured packet map | process/network profiling, namespace routes and failure labs | PCAPs, routes, socket and DNS timelines |
| 2 Containers/local | Shared Dockerfile, Docker build profile, Compose, health checks | deterministic multiarch images, nonroot hardening, Compose state/restart audit | image digests, cgroup isolation, startup and recovery traces |
| 3 Kubernetes basics | No Kubernetes assets in recursive inspected tree | local cluster with Deployments, probes, config, resources, events | rendered manifests, control loop traces and deployed service requests |
| 4 Kubernetes production | HSQLDB default and MySQL profile; Eureka/Config Server | CNI packet analysis, entry/policy, PVC/CSI + MySQL, RBAC/admission | end-to-end traffic, denied policies, restore tests |
| 5 AWS/EKS | No Terraform/EKS assets | disposable VPC/IAM/ECR/EKS/RDS environment with budget/cleanup gates | sanitized Terraform plan, deployed digest, reachability and bill |
| 6 Delivery/GitOps | Basic Maven GitHub Actions packaging; no GitOps | reviewed CI, provenance, SBOM, signing, Helm, Argo CD, IaC gates | immutable artifacts, sync history, drift/rollback |
| 7 SRE/operations | Prometheus/Grafana and Zipkin configs; JMeter plan; Chaos Monkey | correlated observability, SLOs, alerts, drills, backups and incident response | traces, burn-rate alerts, incident timeline and restoration |
| 8 Staff-level platform | No reusable platform templates | Karpenter and cost controls, multi-env golden path, transfer application | scaling cost curve, self-service proof, second-app readiness |

## Invariants across evolution

- Preserve PetClinic core flows (owners, pets, vets, visits); change domain semantics only if a targeted engineering hypothesis justifies a controlled extension.
- Keep optional GenAI isolated; avoid external model API charges and credentials in baseline tests.
- Keep exact link between academy lesson SHA and PetClinic implementation SHA.
- Do not confuse the upstream external Config Server repository with app source. Pin its version before reproducibility tests.
- Favor ephemeral companion labs for Kafka/Redis or exotic workloads. Integrate them only when required to learn distinct infrastructure competency.
- Preserve rollback and a last-known-good checkpoint before every potentially breaking change.
- Test on local Docker/Kubernetes before AWS; all cloud expenses require cost estimates, ownership tags, safeguards and teardown verification.

## Proposed initial application experiments (not performed)

1. `./mvnw -B -ntp verify` with JDK 17; inventory any dependency download, compilation and test issues.
2. Validate `docker compose config`, service health and external Config Server behavior while retaining original tag/digest provenance.
3. Capture `curl` timings for API Gateway → Customers/Visits aggregation, then disconnect Discovery/Config and measure recovery.
4. Run a read-only and non-root image experiment; test stop signal, JVM exit, memory/CPU throttling.
5. Record baseline telemetry with JMeter load and compare observed thresholds before resource tuning.

## Final transfer challenge

The original Food Ordering Platform remains **Course 2-owned**, not this course's cumulative platform. After completing Course 3, attempt to deploy an independently selected second Spring application (potentially FOP when available) using reusable golden paths, backed by new discovery, migration risk and acceptance evidence. Transfer is not a prerequisite for beginning Course 3.
