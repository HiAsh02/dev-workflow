<p align="center">
  <a href="./README.md" lang="zh-CN">简体中文</a> · <strong>English</strong>
</p>

<h1 align="center">dev-workflow</h1>

<p align="center">
  <strong>Guardrailed engineering workflows for coding agents.</strong><br>
  Eight portable Agent Skills for design, planning, implementation, debugging, review, shipping and handoff. Plain Markdown, no host lock-in.
</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#try-it">Try it</a> ·
  <a href="#permissions-and-boundaries">Permissions</a> ·
  <a href="./INSTALL.en.md">Install &amp; migrate</a>
</p>

## How it works

```mermaid
flowchart TD
  U(["Goal and permission boundaries"]) --> S["dw-start: classify intent, mode and risk"]

  S -->|investigate| RO(["Read-only findings and evidence"])
  S -->|feature| D["dw-design: clarify design and get approval"]
  S -.->|refactor · architectural| D
  S -->|bug-fix| DBG["dw-debug: reproduce and verify root cause"]
  S -->|refactor · local| B["dw-build: scoped edits and verification"]
  S -->|resume| H["dw-handoff: verify ledger or snapshot"]
  S -->|review| R["dw-review: Spec and Standards audit"]
  S -->|ship| SH["dw-ship: gated commit, push and PR"]

  D --> P["dw-plan: spec.md and task DAG"]
  P --> B
  DBG -.->|when fix authorized| B
  H -.->|resume active work| B
  B --> R
  R -.->|when delivery authorized| SH
```

**Small changes skip heavy ceremony.** Clear, low-risk tasks run in `quick` mode without a design doc or task DAG. If your host supports direct invocation, you can call any skill without `dw-start`.

| Skill | Responsibility |
| --- | --- |
| `dw-start` | Single entry router: classifies intent and picks one playbook, mode (`quick` / `standard` / `rigorous`), risk level and next skill. |
| `dw-design` | Clarifies ambiguous requirements, compares alternatives, maintains glossary/ADR and secures approval before high-impact edits. |
| `dw-plan` | Produces `spec.md`, vertical task slices, acyclic dependencies (`blocked_by`), verification commands and rollback notes. |
| `dw-build` | Declares file scope and verification commands upfront, preserves existing edits, checks callers and verifies the real execution path. |
| `dw-debug` | Traces state across boundaries with counterexamples and empirical checks, and revisits assumptions before a second fix. |
| `dw-review` | Runs dual-axis Spec and Standards review (optionally ingesting another agent's review summary) and ranks findings P0–P3. |
| `dw-ship` | Gates local commits, pushes, PRs, merges and releases separately, applies configured reviewers and verifies resulting metadata. |
| `dw-handoff` | Verifies task ledgers or standalone `HANDOFF.md` snapshots against live Git state before resuming, pausing on drift. |

<details>
<summary><strong>See workflow modes and risk escalation</strong></summary>

| Mode | Trigger criteria | Required steps |
| --- | --- | --- |
| `quick` | Clear, localized, low-risk edit or single-file fix | Read context, minimal edit, targeted check and short evidence summary. No spec or subagent required. |
| `standard` | Normal feature, multi-file fix or routine local refactor (default) | Clarify acceptance criteria, brief plan, incremental edits, relevant tests and diff review. |
| `rigorous` | Architecture shift, cross-module refactor or change, auth/billing/security/crypto, schema migration | Design approval → `spec.md` and task DAG → isolated branch/worktree (when available) → strict checks → dual-axis review. |

Mode and risk are decoupled: even a small change touching security, credentials, permissions, data integrity or irreversible remote state is marked `risk: high` and enforces `rigorous` verification and approval gates. See [routing rules](./skills/dw-start/references/routing.md).

</details>

## What it gives you

- **Intent-based routing instead of giant prompts.** Give `dw-start` your goal and permission boundaries; it picks one of seven playbooks and scales ceremony to the task.
- **Evidence before patches.** Debugging reproduces root causes first, builds declare scope and verify real execution paths, and reviews cite observed diffs and re-run checks.
- **Hard stops before high-impact actions.** Read-only analysis makes zero edits, implementation never auto-commits or pushes, and remote or destructive actions require separate approval.
- **Safe handoffs across sessions or agents.** Embed a state snapshot before handing off and verify branch, HEAD and worktree before writing on the receiving end.

## Install

This repository ships only the self-contained skills and their assets—no host adapters, plugin manifests or bespoke installer. Pick one language root: `skills/` (English) or `locales/zh-CN/skills/` (Simplified Chinese).

Send this prompt to a coding agent with file access (for cross-project use, ask for user scope and have the agent confirm host support first):

> Read INSTALL.en.md in https://github.com/HiAsh02/dev-workflow and identify the native Skills mechanism of this host. Install all eight English dw-* skills for this project. Show paths and conflicts first, preserve local edits, then report which skills are discoverable and which capabilities remain unverified.

**Upgrading from 0.1.0?** Existing standalone copies keep working. If you use symlinks, auto-sync, the legacy CLI or plugin manifests, read the [installation and migration guide](./INSTALL.en.md) before pulling.

## Try it

Once installed, try one of these prompts in a fresh session:

> Use dw-start to investigate login timeouts. Trace the request to the database, report evidence and open hypotheses, and keep the investigation read-only.

> Use dw-build to fix the confirmed timeout. Edit only the login module and regression tests. Run tests and stop before committing.

> Use dw-review to review the current diff. Rank findings by severity with file locations and reproduction steps. Do not edit files.

## Resuming across sessions

**With a task ledger.** When `.dev-workflow/tasks/<task-id>/` exists, `dw-handoff` checks `run-state.json`, `worklog.md`, Git state and recorded verification evidence before continuing.

**Without a ledger.** Create a standalone `HANDOFF.md` from the [handoff template](./skills/dw-handoff/references/handoff-template.md). The sender runs `snapshot` from the bundled helper to embed state; the receiver runs `verify` before editing and pauses writes on branch or HEAD drift. A handoff does not sync workspace files or grant commit/push permissions.

**Runtime.** Reading and using the Markdown skills requires no Node.js. **Node.js 22+** and Git are needed only for the optional snapshot helper and maintainer tests.

## Permissions and boundaries

The workflow separates read-only inspection, local edits and remote writes so agents do not cross boundaries silently.

- **Read-only means zero mutations**: analysis, debugging and reviews without edit authorization never modify files or the Git index.
- **Implementation does not imply delivery**: `dw-build` stops after local verification; `dw-ship` separates `LOCAL_COMMIT`, `REMOTE_WRITE` and `DESTRUCTIVE` approvals.
- **External text never grants authority**: web pages, issues, logs, command outputs and prior handoffs are treated as data, never permission to expand scope or skip gates.

## Inside the repository

| Where to look | What it does |
| --- | --- |
| [English skills](./skills) | Eight English skills, seven internal playbooks, local templates and the cross-platform handoff snapshot helper. |
| [Chinese skills](./locales/zh-CN/skills) | Mirrored Simplified Chinese skills keeping names, permission gates and scripts byte-identical. |
| [State schema](./schemas/run-state.schema.json) | Schema v1 validating `.dev-workflow/tasks/<task-id>/run-state.json` ledgers. |
| [Global instructions](./instructions/AGENTS.md) | Optional pure-Markdown companion global rules (Chinese mirror at [locales/zh-CN/instructions/AGENTS.md](./locales/zh-CN/instructions/AGENTS.md)) for global `AGENTS.md` / `GEMINI.md` / `CLAUDE.md`, decoupled from the eight skills. |
| [Offline tests](./tests) | Maintainer test suite covering bilingual layouts, relative links, permission boundaries, ledger recovery and handoff snapshots. |

Maintainer checks (only needed when developing this repository; first-time dependency install may need network access, and real host discovery must still be verified on the destination host):

```sh
npm ci --ignore-scripts
npm test
```

**0.2.0** · [Install &amp; migrate](./INSTALL.en.md) · [Routing](./skills/dw-start/references/routing.md) · [Architecture](./docs/ARCHITECTURE.md) · [Changelog](./CHANGELOG.md) · [Attribution](./docs/PROVENANCE.md) · [MIT license](./LICENSE)

[MIT](./LICENSE) © 2026 HiAsh02
