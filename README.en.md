# dev-workflow

[简体中文](./README.md) · **English**

Eight portable Agent Skills for design, implementation, debugging, review, delivery and session handoff. Give `dw-start` a goal and permission boundaries to select the next step.

**0.2.0** · [Install and migrate](./INSTALL.en.md) · [Changes](./CHANGELOG.md) · [MIT](./LICENSE)

## Quick start

Already installed? Try one of these prompts in a fresh session. If your host supports direct invocation, you can select a skill yourself.

> Use dw-start to investigate login timeouts. Trace the request to the database, report evidence and open hypotheses, and keep the investigation read-only.

> Use dw-build to fix the confirmed timeout. Edit only the login module and regression tests. Run tests and stop before committing.

> Use dw-review to review the current diff. Rank findings by severity with file locations and reproduction steps. Do not edit files.

### First installation

Send the following request to a coding agent with file access. For use across projects, ask for user scope and check that the host supports it.

> Read INSTALL.en.md in https://github.com/HiAsh02/dev-workflow and identify the native Skills mechanism of this host. Install all eight English dw-* skills for this project. Show paths and conflicts first, preserve local edits, then report which skills are discoverable and which capabilities remain unverified.

Choose either `skills/` (English) or `locales/zh-CN/skills/` (Simplified Chinese). The installing agent handles paths, registration and any plugin packaging. Report unsupported features before proceeding.

Existing independent copies can keep running. For symlinks, automatic sync or direct manifest loading, read the [migration guide](./INSTALL.en.md) before pulling.

## Key Principles

- **Single source of truth**: 8 core skills (`dw-start`, `dw-design`, `dw-plan`, `dw-build`, `dw-debug`, `dw-review`, `dw-ship`, `dw-handoff`) + 7 internal playbooks under `skills/dw-start/references/playbooks/`.
- **Three workflow intensities**: `quick`, `standard` (default), and `rigorous`, decoupled from risk escalation so small high-risk changes still enforce strict verification.
- **Explicit authorization gates**: Read-only investigation makes zero edits; implementation does not imply commit/push; `dw-ship` separates `LOCAL_COMMIT`, `REMOTE_WRITE`, and `DESTRUCTIVE` approvals.
- **Runtime**: Reading Markdown requires no Node.js. Use Node.js 22 or later for maintainer tests and the optional snapshot helper.

## Core Skills

| Skill | Responsibility |
|---|---|
| `dw-start` | Single entry router: classifies intent, selects one playbook, mode (`quick`/`standard`/`rigorous`), risk level, and next skill |
| `dw-design` | Clarifies requirements, alternatives, glossary/ADR, and secures design approval before high-impact edits |
| `dw-plan` | Produces `spec.md`, vertical task slices, acyclic dependencies (`blocked_by`), verification commands, and rollback notes |
| `dw-build` | Declare file scope and checks, protect existing edits, inspect callers and verify the real execution path |
| `dw-debug` | Trace state across boundaries, test counterexamples, measure performance and revisit assumptions before a second fix |
| `dw-review` | Optionally use review context from another agent, check interfaces and evidence against Spec and Standards, and rank findings P0–P3 |
| `dw-ship` | Gate commit, push, PR, merge and release separately. Apply configured reviewers and verify the resulting metadata |
| `dw-handoff` | Verify state before resuming from a task ledger or standalone HANDOFF.md |

## Resuming work

With a `.dev-workflow/tasks/<task-id>/` ledger, check `run-state.json`, `worklog.md`, Git state and evidence first. Otherwise use the [handoff template](./skills/dw-handoff/references/handoff-template.md) to create a standalone `HANDOFF.md`.

The sender embeds the output of `snapshot` in the handoff. The receiver needs access to the repository and document and runs `verify` on the specified file before editing. Pause writes to that repository on branch or HEAD drift. A handoff neither transfers files nor grants commit or push permissions.

## Maintenance and license

[Routing](./skills/dw-start/references/routing.md) · [Architecture](./docs/ARCHITECTURE.md) · [Attribution](./docs/PROVENANCE.md)

Maintainers can run the offline suite below. Installing test dependencies may require network access. Tests cover bilingual layouts, links, permissions, ledger recovery and handoff snapshots. Verify discovery on the destination host.

```sh
npm ci --ignore-scripts
npm test
```

[MIT](./LICENSE) © 2026 HiAsh02
