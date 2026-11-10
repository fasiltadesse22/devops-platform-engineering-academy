# Academy reading-design checkpoint V0.5 — editorial technical learning

**Date:** 2026-11-10. Improved readability of continuously rendered technical content without changing course scope. Shared Markdown presentation now distinguishes sections, paragraphs, technical notes, labs, code diagrams, lists, and tables through typography and semantic colors in both themes. The condensed definition paragraph in Part 1.1.1 was reformatted into five separate existing definitions; no conceptual content intentionally removed. All roadmap, blueprint, manuscript, experiments and sidebar navigation remain. PetClinic unchanged. [PR #5](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/5) merged into `main` as squash commit `98e79df3236e99134a48f691d50f2edd1ee06ed9`. [GitHub Actions run 42826416981](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42826416981) passed production build, lint, curriculum tests, isolated Linux lab and six desktop Chromium tests, including computed paragraph spacing, code/table/callout rendering and both dark/light screenshots.

---

# UI checkpoint V0.4 — expandable tree, continuous reading and theme

**Date:** 2026-11-10. The React academy has a left-sidebar Phase → Cluster → Chapter → Part → Lesson-section tree, full continuous Part 1.1.1 reading, continuous blueprint part specifications, persistent dark/light appearance and improved type hierarchy. No curriculum text has been removed and no additional lessons are claimed. PetClinic remains unchanged. [PR #4](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/4) merged into `main` (squash commit `9481ca2801a7f8861a74f99eeedb75e5b969a9e0`). [GitHub Actions run 42823800255](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42823800255) passed TypeScript/Vite production build, lint, curriculum tests, isolated Linux lab and desktop Chromium smoke checks for the sidebar hierarchy, continuous reading, and theme persistence. Dark and light screenshots are attached to that workflow run.

---

# Course 3 Progress Ledger — V0.3

**Date:** 2026-11-10.  
**Academy:** Part 1.1.1 learning manuscript and interactive React release V0.3.  
**Master scope:** `docs/roadmap/MASTER_ROADMAP_V1.md` unchanged.  
**Blueprint:** `docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md` unchanged; 7 chapters, 24 scoped parts.  
**Lesson 1.1.1:** Authored and available; standalone Linux execution tests recorded. **Independent learner mastery not certified.**  
**Other 23 parts:** Planned; no manuscripts or labs claimed.  
**PetClinic:** `e8b747ab522721076cacb5cf688eb8a54ba8c5c9` unchanged; no build or runtime verification.  
**Next target:** `1.1.2 — Process identity, ancestry, fork/exec and thread ownership`.

## Work completed

- [x] Read authoritative roadmap, blueprint, execution contract, audit, project evolution and progress.
- [x] Inspect PetClinic fork main and source configuration at pinned baseline.
- [x] Decide no artificial PetClinic modification needed for kernel image-launching concept; preserve PetClinic SHA.
- [x] Execute controlled Linux lab (GCC, ELF metadata, same-PID exec, procfs inspection, EACCES/ENOENT/ENOEXEC) in isolated Debian 13 container.
- [x] Store real evidence separately from illustrative traces; strace not installed.
- [x] Author full mechanism-level lesson with failure diagnoses, PetClinic boundary, safe labs and Senior/Staff oral challenges.
- [x] Integrate structured diagrams, stage selection, shell-versus-exec paths, interactive quizzes and full manuscript source into React.
- [x] [PR #3](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/3) merged to main as squash commit `13bfa1233b9ecd521faa0def44242f81aa26f6cb`.
- [x] [GitHub Actions 42820430944](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42820430944) passed TypeScript/Vite production build, lint, curriculum/unit tests, bounded Linux exec lab and desktop Chromium smoke.
- [ ] Run strace on an owned Linux VM and complete PetClinic gateway baseline (not executed).

## Status taxonomy

- Source-inspected PetClinic: yes, unchanged.
- Linux toy experiment runtime-verified: yes, controlled sample with environment and output recorded.
- PetClinic runtime-verified: **no**.
- React app build/browser verified: see linked CI run after branch integration.
- Learner mastery: **unassessed**.

## Phase 0 / V0.2 provenance

- [Phase 0 PR #1](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/1)
- [Cluster 1.1 blueprint PR #2](https://github.com/fasiltadesse22/devops-platform-engineering-academy/pull/2)
- [V0.2 CI run 42815069629](https://github.com/fasiltadesse22/devops-platform-engineering-academy/actions/runs/42815069629)

Do not claim that a successful React test runs Linux or PetClinic. The next part begins from the latest academy checkpoint and unchanged PetClinic baseline.
