# PetClinic Baseline Audit V1

**Audit date:** 2026-11-10  
**Fork:** https://github.com/fasiltadesse22/spring-petclinic-microservices  
**Pinned application commit:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9`  
**Upstream:** https://github.com/spring-petclinic/spring-petclinic-microservices  
**Upstream `main` at audit:** same SHA as fork (`e8b747ab522721076cacb5cf688eb8a54ba8c5c9`)  
**External configuration repository:** https://github.com/spring-petclinic/spring-petclinic-microservices-config (`main` tree SHA observed: `323993ce2519c6d02df63e08bf4458d123d3b611`; pin an immutable commit before reproducibility claims).  
**Evidence level:** GitHub source inspection only. No local Maven build, container startup, live endpoint probe, database test, or deployment executed in this environment.

## 1. Source-inspected inventory

The parent `pom.xml` declares **8 Maven modules**, Spring Boot **4.0.1**, Spring Cloud **2025.1.0**, and Java **17**. This is an actual forked codebase, not a planned application.

| Module | Role and observations | Evidence |
|---|---|---|
| `spring-petclinic-customers-service` | Owner/pet data, Spring MVC/JPA, HSQLDB dependency, MySQL connector | `pom.xml`, service `pom.xml`, resources |
| `spring-petclinic-vets-service` | Vets and specialties, MVC/JPA, local cache, HSQLDB/MySQL | module POM, `application.yml` |
| `spring-petclinic-visits-service` | Pet visits, MVC/JPA, HSQLDB/MySQL | module POM, `application.yml` |
| `spring-petclinic-api-gateway` | Spring Cloud Gateway WebFlux, load-balanced `lb://` routes, circuit breaker and retry; owner-details aggregation calls Customers and Visits | `application.yml`, `ApiGatewayController.java` |
| `spring-petclinic-config-server` | Spring Cloud Config server; default Git URI points to **separate upstream config repository** | `application.yml` |
| `spring-petclinic-discovery-server` | Netflix Eureka discovery server | service config and Maven dependencies |
| `spring-petclinic-admin-server` | Spring Boot Admin operational UI | module files, README |
| `spring-petclinic-genai-service` | Optional Spring AI chatbot; provider credentials and external API behavior create extra startup/cost risk | module POM and `application.yml` |

The frontend is **Vue.js**, packaged with the gateway through WebJars; the **learning academy is separate and will use React + TypeScript**. Do not confuse these UIs.

### Request path

Browser -> API Gateway -> Eureka-resolved Customers/Vets/Visits (and optional GenAI). A gateway endpoint composes Customers and Visits responses. Config Server is a startup/configuration dependency. Traces and metrics are sent to separate supporting services. This path must be measured and verified before being described as runtime-validated.

### Storage

The README documents **in-memory HSQLDB** by default and an alternative **MySQL profile**. Schemas/data SQL are present under Customers/Vets/Visits. A durable managed database, volume strategy, schema migration and recovery testing are **course evolution targets**, not baseline capabilities. Do not assume existing database isolation or migration guarantees without further inspection.

## 2. Current delivery and operations baseline

| Capability | Observed source evidence | Status |
|---|---|---|
| Maven multi-module build | `pom.xml`, Maven wrapper, Java 17, `buildDocker` profile | Source-inspected; build not executed |
| CI | `.github/workflows/maven-build.yml` builds a Maven package on main/pull requests, JDK 17 | Source-inspected; no workflow runs appeared in fork during audit |
| Container images | Shared `docker/Dockerfile` multi-stage jar layer extraction, Eclipse Temurin 17; Docker build profile | Source-inspected; image build unverified |
| Local orchestration | `docker-compose.yml` defines eleven services, dependencies and health checks | Source-inspected; Compose startup unverified |
| Traffic ports | Gateway 8080; customers 8081; visits 8082; vets 8083; genai 8084; config 8888; discovery 8761; admin 9090; Zipkin 9411; Grafana 3030; Prometheus 9091 | Compose declarations; actual readiness unverified |
| Metrics | Micrometer Prometheus registry; static target scraping in `docker/prometheus/prometheus.yml` | Config-inspected, not measured |
| Dashboards | Grafana image, provisioning files and PetClinic dashboard JSON | Source-inspected |
| Tracing | Zipkin container and Spring tracing dependencies | Config-inspected |
| Load exercises | JMeter plan `spring-petclinic-api-gateway/src/test/jmeter/petclinic_test_plan.jmx` | Present, not executed |
| Fault injection | Chaos Monkey dependencies and helper scripts documented | Source-inspected, not executed |
| Kubernetes/Helm | No manifests/charts in recursive baseline file tree | Absent in inspected tree |
| Terraform/AWS/EKS | No `.tf`/EKS deployment assets in inspected tree | Absent in inspected tree |
| GitOps/Argo CD | No application desired-state repo or Argo CD app in baseline tree | Absent in inspected tree |
| SLO/alerts/runbooks | No complete system of SLOs, alerts and runbooks established in inspected tree | Planned |
| Supply chain | No complete provenance/signing/SBOM promotion flow established | Planned |

**Safety boundary:** The GenAI service's Compose definition passes `OPENAI_API_KEY`/`AZURE_OPENAI_KEY` from environment. Avoid real credentials or paid API calls in basic labs; treat chatbot as optional. No secret values were read or recorded.

## 3. Engineering risks and questions requiring experiments

1. **External configuration availability:** Config Server points at another Git repository. Pin its revision, isolate availability, inspect profile overrides and test cold startup/offline behavior.
2. **Non-deterministic image source:** Compose refers to `springcommunity/*` image names without immutable digests. Compare rebuilds, attestations and digest-based deployments.
3. **Image runtime:** Shared Dockerfile layers the Boot jar but does not explicitly declare a non-root `USER`; experiment with UID, filesystem permissions, read-only root FS, signal propagation, and hardened bases.
4. **Architecture choice:** Eureka plus Config Server is useful to compare with Kubernetes Service DNS, ConfigMaps, Secrets and GitOps, but do not remove them without compatibility and failure analysis.
5. **Stateful behavior:** In-memory HSQLDB is disposable. Introduce persistent storage and restore tests before claims about durability or production readiness.
6. **Operational stability:** Compose memory limits are 512 MiB on Java application services, 256 MiB on Prometheus/Grafana. Require profiling and memory budget experiments rather than assuming suitability.
7. **Monitoring limitations:** Prometheus targets are static service names. Prove scraping, labels, cardinality, retention, alerting and visibility during scaling/restarts.
8. **Gateway semantics:** `Retry` filter is configured for POST / 503, one retry. Analyze operation safety, duplicate side effects and timeouts with Course 2 boundaries; do not treat retries as automatically correct.
9. **Build fidelity:** Spring Boot 4.0.1 and Spring AI milestone 2.0.0-M1 warrant dependency resolution and integration testing; source inspection is not proof that `./mvnw verify` works.
10. **Cost and security:** AWS infrastructure, managed stateful services, network egress and optional AI calls must be budgeted, explicitly ephemeral and default-off.

## 4. Reproducibility verification plan (not executed)

On a permitted workstation/CI runner, after pinning both the application and external configuration revisions:

```bash
git rev-parse HEAD
java -version
./mvnw --version
./mvnw -B -ntp verify
./mvnw -B -ntp clean install -PbuildDocker -Dcontainer.platform=linux/arm64
docker compose config --quiet
docker compose up -d --wait
docker compose ps
curl -fsS http://localhost:8761/
curl -fsS http://localhost:8080/
docker compose logs --tail=150
```

These commands are a **proposed validation procedure**, not a claim of successful execution. Architecture and available RAM/architecture may require adjusted options; separate the optional GenAI service when credentials are absent. Record exit status, environment, versions, observed endpoints, and any deviations. Later verify an `amd64` build on a suitable runner rather than assuming multi-architecture support.

## 5. What Phase 0 intentionally does not change

- No commit, branch update, dependency upgrade, image push or runtime mutation in PetClinic.
- No AWS resource creation; no credentials.
- No inference of successful Maven, Docker, Compose or integration tests.
- No claim that optional GitHub Actions or external configuration infrastructure is healthy.

## 6. Evolution opportunities linked to curriculum

| Course milestone | PetClinic-specific engineering progression | Evidence expected |
|---|---|---|
| Linux/networking | Request path and socket/route/DNS inspection | packet captures, `ss`, `dig`, latency traces |
| Container internals | Explicit image build, PID1 and non-root experiments | image digest, layer graph, cgroup metrics, signals |
| Local operations | Compose dependencies, startup, failure of config/discovery | readiness timeline, failure injection reports |
| Kubernetes core | Deploy services, ConfigMaps, Secrets, Services, probes, PVC | object status/events, API traffic, DNS evidence |
| Native networking | Compare Eureka routing with Service DNS and ingress | request traces, CoreDNS/CNI packet journeys |
| Stateful platform | HSQLDB-to-MySQL, PV/PVC, backup/restore | consistency checks and successful recovery evidence |
| IaC and cloud | AWS VPC/EKS/ECR/IAM/RDS, Terraform modules, OIDC | plans, drift checks, private connectivity and cost |
| Delivery | Maven CI, scans, SBOM, signing, Helm/Argo CD | reproducible artifact digest and promotion evidence |
| Operability | Prometheus/Grafana/Zipkin -> OpenTelemetry/SLOs | dashboards, trace links, alerts and incident timeline |
| Advanced operations | HPA, Karpenter, chaos, load, DR and cost | measured capacity curves, recovery times, spend |
| Transfer challenge | Deploy a second unfamiliar application via reusable templates | gap analysis, reproducible environment and decisions |

### Supporting workloads policy

Kafka, Redis or other technology may be used as a **companion lab** or narrow extension if a curriculum competency requires it. Do not overwrite PetClinic's business domain or falsely mark an added component as part of upstream.

## 7. Audit coverage and limitations

The GitHub recursive tree contained **200 blob files** at the pinned revision; relevant root/module POMs, README, Compose, Dockerfile, Spring service configs, workflow, Prometheus configuration, gateway controller, license and contributor guidance were examined. The inventory is **not a line-by-line review of all 200 files**. No local clone was available in the restricted runtime, and GitHub's read API does not demonstrate end-to-end build or runtime behavior. GitHub Actions history for the fork returned no runs at the time of inspection.

The baseline project is distributed under **Apache License 2.0**. Keep upstream attribution. The upstream CONTRIBUTING.md explicitly requests that course exercises stay in forks, not upstream PRs.

**Next audit depth:** source-level test coverage, container CVEs, configuration profiles, exact Spring dependency resolution, database topology, gateway load behavior, CI permissions, and live health must be verified as the first executable experiments, not treated as completed in Phase 0.

## 8. Provenance

- Source tree: https://github.com/fasiltadesse22/spring-petclinic-microservices/tree/e8b747ab522721076cacb5cf688eb8a54ba8c5c9
- Root POM: https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/pom.xml
- Compose: https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/docker-compose.yml
- Dockerfile: https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/docker/Dockerfile
- Workflow: https://github.com/fasiltadesse22/spring-petclinic-microservices/blob/e8b747ab522721076cacb5cf688eb8a54ba8c5c9/.github/workflows/maven-build.yml
- External config: https://github.com/spring-petclinic/spring-petclinic-microservices-config
