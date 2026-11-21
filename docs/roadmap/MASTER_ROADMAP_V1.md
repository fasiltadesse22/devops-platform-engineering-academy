# Production DevOps, Cloud & Platform Engineering — Master Roadmap V1.0

**Status:** Authoritative Phase 0 *curriculum specification* (original drafting status, not current implementation progress). For executed parts see the [current progress ledger](../progress/PROGRESS_LEDGER.md) and [session recovery entry](../governance/CURRENT_STATE.md).  
**Revised for:** parallel study with Course 2; Spring PetClinic Microservices as independent cumulative platform project.  
**Application baseline:** `fasiltadesse22/spring-petclinic-microservices@e8b747ab522721076cacb5cf688eb8a54ba8c5c9` (source-inspected only).  
**Reference:** https://www.udemy.com/course/aws-eks-kubernetes-karpenter-devops-production/ — practical reference, not copied syllabus or assumed paid content.

## Mission and non-negotiable contract

Master production systems through causal explanation, implementation, verification, incidents and Staff-level communication, not through memorizing commands. The roadmap is deliberately deeper than a certificate or deployment checklist and progresses from kernel/network behavior into EKS, GitOps, SRE, platform engineering and cross-application transfer. Its **8 phases and 35 concept clusters** are learning boundaries, not fixed-length sessions. A separate blueprint will derive detailed chapters and parts for *each* cluster. Never weaken advanced content relative to introductory content.

**Course boundaries:** Course 1 owns Java/JVM/Spring implementation and application-level network I/O; Course 2 owns domain correctness, distributed consistency, messaging patterns and architectural resilience; this Course 3 owns operating systems, packet forwarding, runtime isolation, platform and cloud networking, delivery, security, availability operations and infrastructure reliability. The three courses are independent in execution. Teach any needed application/distributed prerequisites just in time without duplicating their full syllabi.

**Authoritative artifact separation:** [Academy](https://github.com/fasiltadesse22/devops-platform-engineering-academy) holds roadmap, blueprints and interactive learning. [PetClinic fork](https://github.com/fasiltadesse22/spring-petclinic-microservices) holds application and progressively verified infrastructure. The baseline is *not* production ready; see [audit](../audits/PETCLINIC_BASELINE_AUDIT_V1.md), [evolution map](PROJECT_EVOLUTION_MAP_V1.md) and [execution contract](../contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md).

**Original prompt provenance:** The current Phase 0 user-supplied execution prompt and prior conversation establish the 24-domain minimum. The verbatim historical Course 3 master prompt is **not present in the two repositories**. Accordingly the coverage matrix verifies the supplied 24 domains, not an undocumented exact diff against missing text. If the historical prompt is supplied later, reconcile it explicitly without reducing V1 depth.

## Pedagogy and verification

Every lesson uses **engineering problem → prior knowledge → causal mechanism → hypotheses → implementation → failure injection → measurable evidence → alternatives and trade-offs → architecture/operational decision → explanation to different audiences → independent assessment**. First teach the mechanism on a small reproducible lab when useful, then apply it to the cumulative PetClinic environment. Existing Docker, Maven CI, Prometheus, Zipkin, Eureka and Config Server setups are **objects of reverse engineering**, not completed competencies. Build/rebuild deliberately, pin artifacts, collect actual evidence, and preserve working checkpoints before authoring project-grounded lessons.

For every cluster blueprint, derive chapters and parts only after checking dependency prerequisites and the inherited project checkpoint. Uniform chapter/part contract: define entry and exit criteria, concrete exercise and predicted observation, design alternatives, negative test, failure diagnosis, measurement and decision record, Staff-level explanation, adversarial interview probes and mastery rubric. Flag **source-inspected**, **build-verified**, **runtime-verified**, **planned** and **blocked** evidence separately; never claim labs were run merely because a file exists.

## Phase dependency overview

- **Phase 1 — Operational foundations: Linux, hosts and communication.** Independently trace execution and packet behavior on a Linux host before containers obscure the mechanics.
- **Phase 2 — Container execution and local environments.** Engineer portable, secure, observable OCI workloads and reproduce a multi-service environment.
- **Phase 3 — Kubernetes fundamentals and reconciliation.** Reason from the Kubernetes API, control-plane reconciliation and scheduling to healthy service delivery.
- **Phase 4 — Kubernetes production networking, state and security.** Diagnose and operate real inter-Pod traffic, durable state and hardened workloads under failure.
- **Phase 5 — AWS infrastructure and EKS engineering.** Provision auditable, secure and cost-controlled cloud infrastructure and map Kubernetes behavior onto AWS.
- **Phase 6 — Delivery platforms, Terraform and GitOps.** Build reproducible artifact and desired-state promotion paths with controls and auditable rollback.
- **Phase 7 — Observability, SRE, security and recovery.** Operate to objectives; prevent, detect, diagnose and recover from failure with evidence.
- **Phase 8 — Scaling, capacity, cost and Staff-level platform engineering.** Engineer reusable, efficient and governed platform capabilities and demonstrate transfer to a different application.

**Key prerequisite edges (not an exhaustive DAG):** 1.2→1.4→2.3→4.1→5.2; 1.1→2.2→3.3→8.1; 1.3→4.1/4.2; 2.1→2.4→6.1→6.2; 3.1→3.2→4.3/4.4; 5.1/5.2/5.3→5.4/5.5; 3.4→6.3→6.4; 7.1→7.2/7.3→7.4/8.1; 6.5/7.5/8.2→8.3→8.4. Some cross-cutting security/cost practices begin earlier than their dedicated mastery clusters.

## Cluster-level scope contract

Every cluster below contains *distinct mechanisms, concrete experiment, failure analysis, evidence and boundaries*. When deriving a blueprint, expand all five rather than treating this as the lesson manuscript.

### Phase 1 — Operational foundations: Linux, hosts and communication

**Engineering outcome:** Independently trace execution and packet behavior on a Linux host before containers obscure the mechanics.

#### Cluster 1.1 — Linux execution and diagnostic primitives

- **Engineering question:** How do we explain, implement and operate linux execution and diagnostic primitives in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Process lifecycle, PID 1, signals, exit status, systemd, procfs, cgroups visibility, permissions, file descriptors, ulimits, memory pressure, namespaces overview.
- **PetClinic evolution and controlled experiment:** Trace PetClinic gateway process and JVM resource use on a Linux host; show open FDs, threads, signals and startup.
- **Failure scenarios and competing choices:** Crash loops, orphaned child processes, exhausted descriptors, OOM kills; compare systemd-supervised and direct execution.
- **Instrumentation, verification and diagnosis:** strace, ps, ss, lsof, procfs, journalctl, perf and JVM/OS metrics; explain kernel/userspace handoff. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Covers Linux processes and diagnostics without repeating Course 1 JVM internals. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 1.2 — IP, subnetting, ethernet and routing

- **Engineering question:** How do we explain, implement and operate ip, subnetting, ethernet and routing in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** IPv4/IPv6, CIDR, ARP/ND, L2 versus L3, interfaces, routing tables, longest-prefix matching, TTL/hop limit, gateways, ICMP.
- **PetClinic evolution and controlled experiment:** Route browser to gateway and gateway to Customers; construct isolated host-network topology and predict next hops.
- **Failure scenarios and competing choices:** Wrong routes, asymmetric paths, MTU/fragmentation and blackholes; static vs policy-based routing.
- **Instrumentation, verification and diagnosis:** ip addr/route/neigh, ping, traceroute, tcpdump and route decision tables; packet loss evidence. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Foundation for Docker bridges, Pod CNI and AWS VPC routes. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 1.3 — TCP, UDP, sockets, DNS and TLS

- **Engineering question:** How do we explain, implement and operate tcp, udp, sockets, dns and tls in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Port binding, socket state, handshake/teardown, retransmission, flow/congestion control, TCP keepalive, UDP/datagrams, recursive DNS, caches, TLS identity and handshake.
- **PetClinic evolution and controlled experiment:** Trace HTTP from gateway through Eureka target resolution, TCP establishment, HTTP request and response; capture DNS and TLS labs.
- **Failure scenarios and competing choices:** SYN timeout versus reset, stale DNS, half-open connections, ephemeral-port exhaustion, broken certificate chain; HTTP/1.1 vs HTTP/2.
- **Instrumentation, verification and diagnosis:** ss, dig, curl, openssl s_client, tcpdump and timing breakdown; correlate packets and application logs. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Course 1 owns Java HTTP implementation; Course 2 owns architectural retry/idempotency. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 1.4 — Linux network forwarding, NAT and firewalls

- **Engineering question:** How do we explain, implement and operate linux network forwarding, nat and firewalls in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** iptables/nftables, netfilter hooks, conntrack, SNAT/DNAT, forwarding, bridges, veth, network namespaces, resolv.conf, host firewall.
- **PetClinic evolution and controlled experiment:** Rebuild two-namespaces-to-gateway packet journey using veth bridge and NAT; then identify Compose equivalents.
- **Failure scenarios and competing choices:** Firewall denies, conntrack exhaustion, DNS failures, hairpin NAT, blocked forwarding; iptables vs nftables.
- **Instrumentation, verification and diagnosis:** ip netns, nft list ruleset, conntrack, tcpdump both ends and packet-path diagrams. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Prerequisite to container bridge, CNI and VPC NAT. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 2 — Container execution and local environments

**Engineering outcome:** Engineer portable, secure, observable OCI workloads and reproduce a multi-service environment.

#### Cluster 2.1 — OCI images, builds and software artifacts

- **Engineering question:** How do we explain, implement and operate oci images, builds and software artifacts in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** OCI manifest/config/layers, tags vs digests, overlay filesystem, BuildKit, Maven layering, multi-stage builds, cross-platform targets and cache invalidation.
- **PetClinic evolution and controlled experiment:** Rebuild inherited shared Dockerfile for a PetClinic module; inspect layers, digest, build reproducibility and amd64/arm64 choices.
- **Failure scenarios and competing choices:** Non-reproducible latest tags, missing layers, bloated images, architecture mismatch; Dockerfile vs buildpacks/Jib.
- **Instrumentation, verification and diagnosis:** docker image inspect/history, dive or equivalent, build logs, SBOM, checksum. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** No blind reuse of existing PetClinic images. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 2.2 — Container runtimes, namespaces and cgroups

- **Engineering question:** How do we explain, implement and operate container runtimes, namespaces and cgroups in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** OCI runtime lifecycle, containerd, runc, mount/pid/net/user namespaces, cgroups v2 CPU/memory/PIDs, overlay mounts, seccomp and capabilities.
- **PetClinic evolution and controlled experiment:** Run gateway with nonroot UID, CPU quota, memory budget and signal handling; compare container/host views.
- **Failure scenarios and competing choices:** OOM kill vs JVM OOME, PID1 signal failure, permission denial, throttling, fork bombs; rootless vs rootful.
- **Instrumentation, verification and diagnosis:** /sys/fs/cgroup, docker stats/inspect, nsenter, /proc and exit status evidence. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Linux prerequisites applied to containers. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 2.3 — Docker networking, storage and Compose reliability

- **Engineering question:** How do we explain, implement and operate docker networking, storage and compose reliability in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Bridge networking, published ports, DNS aliases, NAT, volumes, bind mounts, health checks, depends_on, graceful stop and restart policies.
- **PetClinic evolution and controlled experiment:** Reconstruct Compose service graph and config/discovery readiness, examine observability stack and state behavior.
- **Failure scenarios and competing choices:** Eureka startup race, hidden data loss, bad health checks, hostname changes; Compose profiles vs multiple files.
- **Instrumentation, verification and diagnosis:** docker compose config/ps/logs, packet capture, restart timeline, persistence before/after. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Establish measured reproducible local baseline. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 2.4 — Container supply chain and runtime hardening

- **Engineering question:** How do we explain, implement and operate container supply chain and runtime hardening in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Minimal bases, nonroot filesystem permissions, immutable tags, CVE context, distroless trade-offs, provenance, SBOM, image signing, runtime admission prerequisites.
- **PetClinic evolution and controlled experiment:** Harden one PetClinic image without breaking Actuator/TLS; scan and record digest and user metadata.
- **Failure scenarios and competing choices:** Base image CVEs, writable root, secrets in layers, untrusted registry; minimal vs debuggable images.
- **Instrumentation, verification and diagnosis:** scans, image metadata, container runtime probes, signed provenance verification. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Progresses later into Kubernetes admission and CI attestations. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 3 — Kubernetes fundamentals and reconciliation

**Engineering outcome:** Reason from the Kubernetes API, control-plane reconciliation and scheduling to healthy service delivery.

#### Cluster 3.1 — Kubernetes API and control plane

- **Engineering question:** How do we explain, implement and operate kubernetes api and control plane in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** API resources, REST/watch, etcd persistence, desired/observed state, API server admission, controllers, control loops, scheduler and kubelet.
- **PetClinic evolution and controlled experiment:** Map PetClinic gateway Deployment from submitted YAML through API validation, reconciliation, scheduling and startup.
- **Failure scenarios and competing choices:** Controller lag, etcd outage, APIServer unavailability, eventual convergence; declarative vs imperative.
- **Instrumentation, verification and diagnosis:** kubectl get -o yaml, events, API watch, control-plane logs in local sandbox. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Explain control plane before treating kubectl as magic. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 3.2 — Workload controllers and Pod lifecycle

- **Engineering question:** How do we explain, implement and operate workload controllers and pod lifecycle in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Pod spec/status, init/sidecars, Deployment/ReplicaSet, rollout, probes, readiness gates, termination grace, restart semantics, Jobs/CronJobs.
- **PetClinic evolution and controlled experiment:** Deploy Customers/Vets/Visits with readiness/liveness/startup probes; roll update while serving sample requests.
- **Failure scenarios and competing choices:** CrashLoopBackOff, false liveness, late discovery, slow shutdown, incorrect rollout; blue/green vs rolling.
- **Instrumentation, verification and diagnosis:** Pod conditions/events, rollout history, request error curves, logs. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Do not copy Compose startup ordering as Kubernetes truth. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 3.3 — Scheduling, resources and cluster capacity

- **Engineering question:** How do we explain, implement and operate scheduling, resources and cluster capacity in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Node lifecycle, requests/limits, QoS, scheduler filtering/scoring, affinity/anti-affinity, topology spread, taints/tolerations, disruption budgets.
- **PetClinic evolution and controlled experiment:** Measure baseline memory/CPU; tune JVM services and use topology spread across nodes.
- **Failure scenarios and competing choices:** Pending Pods, eviction, throttling, noisy neighbors, overcommit; bin packing vs spreading.
- **Instrumentation, verification and diagnosis:** scheduler events, kubectl top, cgroup stats, pending reasons, availability during drain. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Prerequisite for HPA, Karpenter and cost. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 3.4 — Kubernetes configuration, packaging basics and cluster diagnostics

- **Engineering question:** How do we explain, implement and operate kubernetes configuration, packaging basics and cluster diagnostics in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** ConfigMaps, Secrets, projected volumes, Downward API, env/volume injection, kubectl apply/diff, Kustomize, namespaces, labels and selectors.
- **PetClinic evolution and controlled experiment:** Run pinned Config Server then compare application settings via ConfigMaps and Secrets; debug boot sequence.
- **Failure scenarios and competing choices:** Stale values, secret leaks, config drift, name/selector mismatch; central Config Server vs K8s native config.
- **Instrumentation, verification and diagnosis:** Config diffs, rollout evidence, env/volume checks and sanitized screenshots. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Do not assume a Secret is automatically encrypted or safe. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 4 — Kubernetes production networking, state and security

**Engineering outcome:** Diagnose and operate real inter-Pod traffic, durable state and hardened workloads under failure.

#### Cluster 4.1 — Pod networking, CNI and service connectivity

- **Engineering question:** How do we explain, implement and operate pod networking, cni and service connectivity in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Pod IP model, veth/overlay vs routed modes, CNI ADD/DEL, dataplane routes, overlay encapsulation, CoreDNS, ClusterIP, EndpointSlices.
- **PetClinic evolution and controlled experiment:** Trace gateway -> Customers inside Kubernetes; compare Eureka lb:// routing with ClusterIP DNS.
- **Failure scenarios and competing choices:** Endpoint unready, MTU mismatches, DNS timeouts, hairpin routing; overlay vs native routing.
- **Instrumentation, verification and diagnosis:** tcpdump in namespaces, CoreDNS logs, routes and EndpointSlice changes. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Course 3 owns network dataplane; Course 2 owns service communication policy. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 4.2 — Traffic entry, load balancing and network policy

- **Engineering question:** How do we explain, implement and operate traffic entry, load balancing and network policy in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** kube-proxy iptables/IPVS or eBPF replacement, NodePort, LoadBalancer, Ingress, Gateway API, controllers, TLS termination, NetworkPolicy and CNI enforcement.
- **PetClinic evolution and controlled experiment:** Publish PetClinic gateway, enforce default-deny then allow required flows; route /api paths and TLS.
- **Failure scenarios and competing choices:** Black-holed traffic, broken health checks, wrong TLS chain, overly broad network policies; Ingress vs Gateway API.
- **Instrumentation, verification and diagnosis:** curl path tests, policy matrices, proxy/dataplane traces, external endpoint reachability. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Map each external and east-west hop. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 4.3 — Durable storage and stateful Kubernetes operations

- **Engineering question:** How do we explain, implement and operate durable storage and stateful kubernetes operations in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** PV/PVC, storage classes, CSI provisioning, access modes, expansion, snapshots, StatefulSet identities, database transaction and recovery boundaries.
- **PetClinic evolution and controlled experiment:** Migrate HSQLDB lab to MySQL with durable volume; restart/reschedule nodes; test schema initialization and restore.
- **Failure scenarios and competing choices:** Lost writes, wrong PVC binding, volume attach delay, split-brain assumptions; in-cluster DB vs managed RDS.
- **Instrumentation, verification and diagnosis:** durability checks, PVC and CSI events, backup checksum, integrity verification. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Not a database internals course; production data operations are core. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 4.4 — Kubernetes workload and cluster security

- **Engineering question:** How do we explain, implement and operate kubernetes workload and cluster security in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Authentication, RBAC, service accounts, admission, Pod Security Standards, capabilities, seccomp, audit logging, encryption at rest, secret injection.
- **PetClinic evolution and controlled experiment:** Create least-privilege gateway/service identities, restrict workloads and verify blocked escalation.
- **Failure scenarios and competing choices:** Overprivileged token, exposed dashboard, secret leakage, mutable tags; RBAC vs admission vs network policy.
- **Instrumentation, verification and diagnosis:** kubectl auth can-i, admission denials, audit events, compliance tests. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Supply chain from image to deployed Pod. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 5 — AWS infrastructure and EKS engineering

**Engineering outcome:** Provision auditable, secure and cost-controlled cloud infrastructure and map Kubernetes behavior onto AWS.

#### Cluster 5.1 — AWS foundations, identity and account governance

- **Engineering question:** How do we explain, implement and operate aws foundations, identity and account governance in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** AWS regions/AZs, organizations/accounts, IAM principal/policy evaluation, STS, roles, condition keys, CloudTrail, tags, budgets and limits.
- **PetClinic evolution and controlled experiment:** Design disposable PetClinic lab account; prove role assumption and deny unauthorized actions without long-lived keys.
- **Failure scenarios and competing choices:** Credential leakage, wildcards, quota failures, region sprawl; IAM users vs roles and OIDC.
- **Instrumentation, verification and diagnosis:** policy simulator, CloudTrail records, budget alarms, access analysis. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** No actual paid AWS resources in Phase 0. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 5.2 — VPC networking and secure ingress/egress

- **Engineering question:** How do we explain, implement and operate vpc networking and secure ingress/egress in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** CIDR planning, AZ subnet placement, route tables, internet/NAT gateways, endpoints, SG/NACL differences, ALB/NLB, Route53, ACM/TLS.
- **PetClinic evolution and controlled experiment:** Draw and provision candidate PetClinic network: public ingress with private workloads, NAT/endpoint alternatives.
- **Failure scenarios and competing choices:** Wrong subnet labels, costly NAT, SG deny, cross-AZ paths, DNS split-horizon; single vs multi-AZ.
- **Instrumentation, verification and diagnosis:** flow logs, reachability analyzer, route traces, TLS probes and estimated cost. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Connect Linux packet-path fundamentals to AWS dataplane. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 5.3 — Terraform lifecycle and infrastructure architecture

- **Engineering question:** How do we explain, implement and operate terraform lifecycle and infrastructure architecture in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Providers, resources/data sources, state, planning, graphs, refresh/drift, remote backends/locks, modules, workspaces, imports, policy gates.
- **PetClinic evolution and controlled experiment:** Create versioned Terraform modules for VPC, IAM, ECR and EKS scaffolding with remote-state discipline.
- **Failure scenarios and competing choices:** State corruption, accidental destroy, dependency cycles, environment drift; modules vs copy-paste.
- **Instrumentation, verification and diagnosis:** terraform validate/plan/show, backend lock evidence, drift detection, policy results. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Introduce IaC before expensive cloud implementation. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 5.4 — Amazon EKS and AWS workload identity

- **Engineering question:** How do we explain, implement and operate amazon eks and aws workload identity in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Managed control plane, EKS APIs, node groups, Fargate trade-offs, VPC CNI/IPAM, IRSA/EKS Pod Identity, ECR, ALB Controller, autoscaler boundaries.
- **PetClinic evolution and controlled experiment:** Deploy containerized PetClinic to ephemeral EKS, with ECR and least-privilege workload access.
- **Failure scenarios and competing choices:** CNI IP exhaustion, bootstrap failure, OIDC trust misconfiguration, image pull errors; managed vs self-managed nodes.
- **Instrumentation, verification and diagnosis:** EKS diagnostics, node logs, VPC CNI counters, IAM auth tests, deployment SLO probe. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Distinguish cloud control plane from worker nodes. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 5.5 — Production cloud data, availability and network security

- **Engineering question:** How do we explain, implement and operate production cloud data, availability and network security in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** RDS topology, multi-AZ behavior, database authentication, backups, cloud KMS, Secrets Manager, private endpoints, WAF, DDoS baseline and account isolation.
- **PetClinic evolution and controlled experiment:** Move persistent PetClinic data from in-cluster MySQL lab to RDS; verify private-only access and restore.
- **Failure scenarios and competing choices:** Failover write interruption, DNS stale IP, backup gap, mis-scoped secret; managed DB vs StatefulSet.
- **Instrumentation, verification and diagnosis:** DB connection probes, RDS events, restoration evidence, security tests, cost controls. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Infrastructure owns recovery; Course 2 owns application data semantics. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 6 — Delivery platforms, Terraform and GitOps

**Engineering outcome:** Build reproducible artifact and desired-state promotion paths with controls and auditable rollback.

#### Cluster 6.1 — CI pipelines and reproducible builds

- **Engineering question:** How do we explain, implement and operate ci pipelines and reproducible builds in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Pipeline stages, Maven reactor, caches, tests, artifact immutability, parallel jobs, matrix builds, flaky tests, GitHub Actions permissions.
- **PetClinic evolution and controlled experiment:** Audit inherited Maven workflow then create test, image, SBOM, scan and immutable digest artifacts for all applicable modules.
- **Failure scenarios and competing choices:** Cache poisoning, failing tests, race conditions, unsafe PR credentials; hosted vs self-hosted runners.
- **Instrumentation, verification and diagnosis:** CI run and artifact metadata, test reports, digest provenance. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Avoid simply accepting existing workflow as mastery. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 6.2 — Container registries and supply-chain promotion

- **Engineering question:** How do we explain, implement and operate container registries and supply-chain promotion in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** ECR permissions, OIDC federation, SBOM, provenance, signing, SLSA concepts, vulnerability gate policies, artifact promotion across environments.
- **PetClinic evolution and controlled experiment:** Push signed immutable PetClinic images to ECR from least-privilege workflow; deploy digest not tag.
- **Failure scenarios and competing choices:** Credential theft, mutable tag drift, supply-chain compromise, flaky scans; fail-closed vs risk-accepted gating.
- **Instrumentation, verification and diagnosis:** OIDC claims, signature verification, SBOM and attestation references. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Trace source commit -> build -> deployed digest. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 6.3 — Helm, desired state and release management

- **Engineering question:** How do we explain, implement and operate helm, desired state and release management in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Chart structure, templates, values schemas, hooks, release histories, Kustomize overlays, configuration provenance, chart testing.
- **PetClinic evolution and controlled experiment:** Package multi-service PetClinic in maintainable Helm charts with dev/staging/prod values and safe defaults.
- **Failure scenarios and competing choices:** Template injection, value leakage, incompatible chart upgrades, rollback with DB migration; Helm vs Kustomize.
- **Instrumentation, verification and diagnosis:** helm lint/template/diff, schema tests and rollout verification. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Avoid environment-specific YAML duplication. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 6.4 — Argo CD and GitOps operations

- **Engineering question:** How do we explain, implement and operate argo cd and gitops operations in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Declarative desired state, reconciliation, Application/ApplicationSet, sync waves, drift, self-heal, sync windows, multi-env promotion, Argo RBAC.
- **PetClinic evolution and controlled experiment:** Provision GitOps delivery for PetClinic with controlled image promotion and automated drift detection.
- **Failure scenarios and competing choices:** Controller access failure, accidental destructive sync, secret exposure, failed hook; pull vs push CD.
- **Instrumentation, verification and diagnosis:** Argo sync history, drift detection, deployment provenance, rollback drill. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** No silent deployment from unreviewed PRs. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 6.5 — Infrastructure workflow and policy engineering

- **Engineering question:** How do we explain, implement and operate infrastructure workflow and policy engineering in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Terraform plan review, speculative plans, locks, cost estimation, security scanning, OPA/Conftest/Kyverno, GitHub environments, approval paths.
- **PetClinic evolution and controlled experiment:** Create pull-request-driven IaC plans; enforce least privilege, restricted network paths and spend gates before apply.
- **Failure scenarios and competing choices:** Concurrent state edits, unreviewed destroy, policy bypass; checkov/tfsec and runtime policy distinctions.
- **Instrumentation, verification and diagnosis:** policy decision reports, plan artifacts, approval logs, drift reconciliation. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Staff-level governance built into workflows. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 7 — Observability, SRE, security and recovery

**Engineering outcome:** Operate to objectives; prevent, detect, diagnose and recover from failure with evidence.

#### Cluster 7.1 — Metrics, logs, tracing and telemetry pipelines

- **Engineering question:** How do we explain, implement and operate metrics, logs, tracing and telemetry pipelines in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** OpenTelemetry signals, collection agents/collector, metrics taxonomy, exemplars, cardinality, tracing context, log correlation, retention and sampling.
- **PetClinic evolution and controlled experiment:** Measure existing Micrometer/Zipkin/Prometheus/Grafana, then engineer correlated logs/metrics/traces and collector pipeline.
- **Failure scenarios and competing choices:** Dropped spans, wrong service labels, metric explosion, missing logs during restart; push vs pull.
- **Instrumentation, verification and diagnosis:** trace exemplars, dashboard queries, collector health, log/trace links. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Telemetry must answer operational questions. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 7.2 — SLOs, alerting and incident operations

- **Engineering question:** How do we explain, implement and operate slos, alerting and incident operations in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** SLI design, error budgets, burn rates, multiwindow alerts, incident roles, on-call hygiene, runbooks, postmortems and toil metrics.
- **PetClinic evolution and controlled experiment:** Define gateway availability/latency SLO with synthetic traffic; trigger and triage realistic failure.
- **Failure scenarios and competing choices:** Alert fatigue, false positives, silent incidents, missing high-cardinality context; symptom vs cause alerts.
- **Instrumentation, verification and diagnosis:** alert history, incident timeline, decision log, error-budget calculation. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Separate business guarantees from observable service reliability. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 7.3 — Chaos, resilience, performance and capacity testing

- **Engineering question:** How do we explain, implement and operate chaos, resilience, performance and capacity testing in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Fault injection hypotheses, load models, saturation metrics, latency percentiles, HPA/VPA boundaries, performance profiles, graceful degradation.
- **PetClinic evolution and controlled experiment:** Inject config/discovery outage, kill Pods, throttle CPU, degrade network; run JMeter baseline and compare protections.
- **Failure scenarios and competing choices:** Retry storms, false health probes, split-brain assumptions, load-generator bottleneck; synchronous vs asynchronous failure paths.
- **Instrumentation, verification and diagnosis:** requests/errors over time, saturation curves, recovery measurement and experiment report. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Respect Course 2 correctness boundaries. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 7.4 — Backups, disaster recovery and operational continuity

- **Engineering question:** How do we explain, implement and operate backups, disaster recovery and operational continuity in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** RPO/RTO, snapshot consistency, PITR, backup isolation, restore drills, zonal/regional failures, failover, dependency recovery orders.
- **PetClinic evolution and controlled experiment:** Recover MySQL-backed PetClinic data and cluster/config state in an isolated environment with integrity checks.
- **Failure scenarios and competing choices:** Backups that cannot restore, stale DNS, missing secrets, incomplete config dependency; multi-AZ vs multi-region.
- **Instrumentation, verification and diagnosis:** timed restoration, checksums, RPO/RTO measurement and runbook corrections. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Never claim recovery from backup creation alone. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 7.5 — Security operations and operational threat modeling

- **Engineering question:** How do we explain, implement and operate security operations and operational threat modeling in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Threat modeling, IAM review, workload identity, certificate lifecycle, secret rotation, vulnerability response, detection, audit and incident containment.
- **PetClinic evolution and controlled experiment:** Threat-model public gateway and CI->EKS path; rotate credentials, remediate vulnerable image, inspect audit trail.
- **Failure scenarios and competing choices:** Token exfiltration, privileged container escape, log secret leakage, missed patch; security vs availability tradeoff.
- **Instrumentation, verification and diagnosis:** threat model, remediations, access revocation proof, audit logs. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Platform security across software supply chain. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


### Phase 8 — Scaling, capacity, cost and Staff-level platform engineering

**Engineering outcome:** Engineer reusable, efficient and governed platform capabilities and demonstrate transfer to a different application.

#### Cluster 8.1 — Autoscaling and Karpenter capacity engineering

- **Engineering question:** How do we explain, implement and operate autoscaling and karpenter capacity engineering in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** HPA metrics/control law, VPA recommendations, Karpenter NodePools/NodeClaims, consolidation, disruption, Spot/on-demand, topology and scale-to-zero limits.
- **PetClinic evolution and controlled experiment:** Load PetClinic, trigger HPA and node scale; compare cost and latency of managed node group versus Karpenter.
- **Failure scenarios and competing choices:** Unschedulable Pods, insufficient IP space, oscillation, Spot interruption, interruption budgets; HPA vs cluster autoscaling.
- **Instrumentation, verification and diagnosis:** node lifecycle timeline, latency distributions, savings estimate, eviction events. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Scaling evidence must include user-visible service impact. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 8.2 — FinOps, capacity planning and efficiency

- **Engineering question:** How do we explain, implement and operate finops, capacity planning and efficiency in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Unit economics, resource utilization, AWS cost allocation, right-sizing, reservations/Savings Plans concepts, network egress, storage/observability cost.
- **PetClinic evolution and controlled experiment:** Attribute per-environment PetClinic cost, reduce idle spend, evaluate NAT and AZ data transfer, optimize monitoring retention.
- **Failure scenarios and competing choices:** Unbounded dashboards, idle EKS clusters, overprovisioned JVM heap, expensive NAT; efficiency vs availability.
- **Instrumentation, verification and diagnosis:** cost reports, utilization, cost/per-request estimates, budget alerts. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Every cloud lab has teardown and budget protection. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 8.3 — Internal developer platforms and golden paths

- **Engineering question:** How do we explain, implement and operate internal developer platforms and golden paths in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Platform APIs, self-service templates, paved roads, scorecards, developer experience, multi-tenancy, control-plane abstraction, policy inheritance.
- **PetClinic evolution and controlled experiment:** Create reusable PetClinic service deployment template with CI/CD, service identity, observability, alert and IaC conventions.
- **Failure scenarios and competing choices:** Platform lock-in, hidden complexity, overly permissive self-service, opaque ownership; Backstage-style catalog vs thin templates.
- **Instrumentation, verification and diagnosis:** new service provision exercise, time-to-first-deploy, policy checks, operational ownership evidence. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Staff scope: explain interfaces, adoption, governance and trade-offs. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.


#### Cluster 8.4 — Production readiness review and transfer challenge

- **Engineering question:** How do we explain, implement and operate production readiness review and transfer challenge in a production-like system, and how would we distinguish its failure from neighboring layers?
- **Core mechanisms and implementation scope:** Architecture review, operational readiness, risk register, SLO/cost/security acceptance, incident game day, migration runbook, independent transfer.
- **PetClinic evolution and controlled experiment:** Deploy second unfamiliar Spring Boot application using reusable capabilities without copying PetClinic-specific manifests.
- **Failure scenarios and competing choices:** Assumed portability, missed external config, secret drift, untracked data, architecture coupling; reuse vs bespoke exceptions.
- **Instrumentation, verification and diagnosis:** independent deployment, failure experiment, acceptance review, documented deviations. Collect source/command/metrics/trace evidence; state what was predicted, observed, not executed and not proven.
- **Prerequisite/quality-attribute perspective:** Derive relevant dependencies from the phase graph. Evaluate performance, reliability, security, operability, cost, failure blast radius and reproducibility; explain why the next cluster depends on this one.
- **Boundaries and misconception checks:** Capstone proves transferable platform expertise. Explicitly challenge tool-command fluency ≠ mechanism mastery, deployment success ≠ operational readiness and dashboards ≠ observability.
- **Staff-level acceptance:** Independently design at least two defensible approaches, justify the selected approach under constraints, reproduce a failure and recovery, communicate a causal sequence with evidence, and answer adversarial questions about trade-offs and rollback. Detailed chapter/part rubric is generated in cluster blueprint.



## Project checkpoints, state and experiments

The **project baseline is immutable**; work on topic branches in the PetClinic fork, preserve Git SHAs, avoid editing the upstream training repository. Early phases reproduce and harden Compose. Mid phases build Kubernetes local and AWS/EKS resources. Later phases add CI/registry/GitOps, telemetry, capacity, backup/restore, operational governance and a portable golden path. Never automatically upgrade every dependency. If a concept (Kafka/Redis) lacks direct PetClinic use, add a small companion lab only when it teaches distinct infrastructure competency. No real API keys, long-lived AWS credentials or paid cloud resource creation in Phase 0. Use explicit cost budget, IAM least privilege, review gates and cleanup for later AWS labs.

## Mastery and completion

Completion requires independent proof of Linux/network packet journeys; reproducible secure OCI builds; Kubernetes reconciliation, dataplane, storage and security; Terraform and AWS network/EKS operations; CI provenance and GitOps rollback; SLO-driven incident handling and restore verification; autoscaling/cost evidence; platform templates; and successful **transfer to an unfamiliar application**. Measure knowledge through prediction accuracy, working artifacts, diagnostic speed, explanation quality, negative tests and architecture decision records—not checkboxes for content consumed.

## Scope and traceability

All **24 mandatory domains** from the Phase 0 prompt must map to clusters, experiments and mastery evidence in [Coverage Traceability Matrix](COVERAGE_TRACEABILITY_MATRIX_V1.md). Any missing historical requirements must be added in a versioned revision after exact-source reconciliation. Changes require version history and explicit migration/mapping for altered cluster IDs.

## Roadmap change log

- **V1.0:** Switched Course 3 cumulative baseline from future completed Food Ordering Platform to pinned independent PetClinic fork; Course 2 no longer blocks study.
- Integrated networking as layered foundation and applied Linux/Docker/Kubernetes/AWS capability.
- Added explicit external Config Server repository and optional GenAI credential/cost guardrails.
- Made production workload gaps (managed state, release controls, GitOps, incident/DR, supply chain and developer platform) dedicated evolution targets.
- Created numbered phases/clusters and a separate React application foundation without claiming lesson completion.
