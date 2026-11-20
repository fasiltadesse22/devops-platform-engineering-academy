# Mandatory Coverage and Traceability Matrix V1

**Cluster 1.1 blueprint mapping:** [Linux Execution and Diagnostic Primitives — 7 chapters / 24 parts](../blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md). This adds detailed learning coverage to the first Linux cluster without changing the 24-domain or 35-cluster master scope.

**Scope:** All 24 explicit domains in the attached Phase 0 execution prompt. Mapping is to **curriculum ownership, planned experiment, expected evidence**, not to completed labs. The original historical Course 3 prompt text was not available in the examined repositories, so an exact historical diff is not asserted.

| # | Mandatory domain | Owning clusters | Planned PetClinic or companion experiment / evidence |
|---|---|---|---|
| 1 | Linux hosts and diagnostics | 1.1, 2.2 | Observe processes/PID1/FD exhaustion and cgroup kill; host/container evidence |
| 2 | TCP/IP, DNS, routing, NAT, TLS | 1.2, 1.3, 1.4 | Capture gateway DNS/TCP path, NAT and TLS proof; diagnostic fault case |
| 3 | Linux network namespaces, veth, bridges, packet filters | 1.4, 2.3 | Namespace topology and Compose packet path; nft/conntrack evidence |
| 4 | OCI containers, runtimes, cgroups, security | 2.1, 2.2, 2.4 | Layer/hash, namespace, quota and non-root runtime tests |
| 5 | Docker, Compose, networking, storage and registries | 2.1, 2.3, 2.4, 6.2 | Compose startup failure, persistent volume, digest promotion |
| 6 | Kubernetes control plane, etcd, scheduler and controllers | 3.1, 3.3 | Watch API status changes and trace reconciliation and scheduling |
| 7 | Kubernetes Pod lifecycle, scaling, deployment and resources | 3.2, 3.3, 8.1 | Rollout/eviction/scale test and Pod telemetry |
| 8 | Kubernetes CNI, DNS, Service, ingress, Gateway and policies | 4.1, 4.2 | Trace Pod and ingress packets through dataplane and default deny |
| 9 | Kubernetes CSI, PV/PVC and StatefulSet | 4.3, 7.4 | MySQL persistence, failed attach, snapshot and restore |
| 10 | Kubernetes RBAC, identity, admission and Secrets | 3.4, 4.4, 7.5 | Denied action, admitted/rejected Pod and sanitized Secret test |
| 11 | AWS accounts, IAM and production foundation | 5.1, 5.5 | Assumed role/explicit deny, CloudTrail and tagged budget |
| 12 | AWS VPC, private networking, NAT, SGs, ALB, DNS | 5.2, 5.5 | Subnet paths, flow logs, TLS and egress cost |
| 13 | Amazon EKS managed control plane and node operations | 5.4, 8.1 | Bootstrap, CNI IP use, workload identity and scaled node evidence |
| 14 | Terraform state, modules, drift and environment controls | 5.3, 6.5 | Reviewed plan, remote lock, drift and policy rejection |
| 15 | GitHub Actions, CI/test/build/scan/packaging | 6.1, 6.2 | Maven CI reports, digest and provenance with least privilege |
| 16 | Helm packaging, release and configuration | 6.3 | Chart render/schema, rollback and configuration diff |
| 17 | Argo CD GitOps and application reconciliation | 6.4 | Desired state promotion, drift self-heal and controlled rollback |
| 18 | Metrics, logs, tracing, OTEL, Prometheus, Grafana | 7.1 | Correlated request across gateway/services, log and SLO dashboard |
| 19 | SRE SLIs/SLOs, error budgets, incidents | 7.2, 7.3 | Multi-window alert, incident timeline and burn rate evidence |
| 20 | HPA, Karpenter, node and capacity autoscaling | 3.3, 8.1 | Load-driven HPA/NodeClaim with cost and latency |
| 21 | Production security and supply-chain hardening | 2.4, 4.4, 6.2, 7.5 | SBOM signature, CVE remediation, RBAC denial, audit |
| 22 | Cloud cost and resource-efficiency engineering | 5.1, 8.2 | Budget cap, right-size report, cost-per-request, teardown |
| 23 | Backups, restoration, DR and availability testing | 4.3, 5.5, 7.4 | Restored records, RPO/RTO measured, failover game day |
| 24 | Internal developer platforms, golden paths, governance | 6.5, 8.3, 8.4 | Second service golden path and second application transfer |

## Dependency and boundary checkpoints

- Linux process/syscall knowledge precedes container PID and cgroup behavior; IP/routing and NAT precede Docker and Kubernetes packet routing.
- DNS/TCP and TLS foundations precede Kubernetes Services, Gateway API and AWS load balancing.
- Controller mechanics and scheduling precede resource tuning, HPA and Karpenter.
- Storage and CSI precede backup recovery; source control, artifact provenance and Helm precede GitOps promotion.
- Telemetry must precede SLOs/alerts; controlled failure experiments precede capacity and DR sign-off.
- Course 1 owns Java/Spring execution implementation; Course 2 owns distributed correctness and consistency; Course 3 owns infrastructure execution and incident operations.
- Emerging technologies (eBPF CNI, Gateway API, EKS Pod Identity, OPA/Kyverno, supply-chain attestations) are included as mechanism comparisons, not unverified baseline features.

## Validation counts and limitations

**24 of 24 mandatory domains mapped to one or more owning clusters.** This is text coverage validation, not evidence of mastery, live deployment or experimental success. Cross-cluster overlap is intentional when one subject deepens across network, runtime and cloud layers; the deep-learning blueprint must identify a primary owner and avoid repeating its entire explanation verbatim.

For each future lesson, replace the planned evidence statement with actual source SHA, command/run result, runtime observations, negative-test outputs, and checkpoint references. Keep the missing historical input limitation open until the original prompt is supplied.


## Part 1.1.5 evidence checkpoint (Academy V0.9)

Child lifecycle / PID1 competency belongs to Cluster 1.1, Part 1.1.5. Its separate evidence record is [Part 1.1.5 actual Linux observations](../../evidence/cluster-1-1/part-1-1-5/EXECUTION_EVIDENCE_V1.md), including wait/reap, temporary zombie, live orphan, child subreaper, SIGCHLD coalescing, WNOWAIT and process-versus-thread distinctions. Optional PID-namespace runtime experiment **G remains blocked** by runner permission denial. This checkpoint does not change the authoritative 24-domain/35-cluster mapping, nor does it imply PetClinic execution or learning mastery.
