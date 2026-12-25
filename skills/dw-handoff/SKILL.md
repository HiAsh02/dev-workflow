---
name: dw-handoff
description: >-
  Recovers or hands off engineering tasks across sessions or agents by
  reconciling disk task ledgers (run-state.json, worklog.md) against actual Git
  status, HEAD SHA, and evidence files. Never treats historical approvals as
  standing permission for commits or remote writes.
license: MIT
---

# dw-handoff

## Purpose

Enable accurate, non-duplicative session resumption and cross-agent handoff grounded in verified disk and Git state rather than stale chat summaries.

## When to use

- Resuming an interrupted task after context compaction, session restart, or switching coding agents.
- Writing a final checkpoint/retrospective handoff before ending an incomplete session.

## Do not use

- For brand-new `quick` single-turn tasks that require no cross-session state.
- To fabricate missing test evidence or infer remote shipping approval from previous turns.

## Inputs

- Existing `.dev-workflow/tasks/<task-id>/run-state.json`, `worklog.md`, and `spec.md` (if present), **or** a standalone `HANDOFF.md` snapshot (see [handoff-template.md](./references/handoff-template.md)).
- Live read-only Git state (`git status`, `git rev-parse HEAD`, `git diff`).
- Current user instruction and current-turn authorization tier.

## Capabilities

- Works cleanly across any agent without scanning unrelated projects or private session histories.
- Validates `run-state.json` strictly and treats filesystem + Git ground truth as higher authority than chat notes.
- Supports a zero-dependency cross-platform snapshot helper ([handoff-snapshot.mjs](./scripts/handoff-snapshot.mjs), Node.js >= 22) for repositories without `.dev-workflow/tasks/` ledgers.

## Procedure

### Mode A — Task Ledger Mode (`.dev-workflow/tasks/<task-id>/`)

1. **Locate and validate ledger**:
   - Read `.dev-workflow/tasks/<task-id>/run-state.json` and `worklog.md` if present.
   - If `run-state.json` is malformed or fails schema validation, **stop**, mark state `blocked`, preserve the file intact for forensics, and report the exact parse/schema error.
2. **Reconcile with live repository state**:
   - Run read-only `git status --short --branch` and `git rev-parse HEAD`.
   - For every step marked `done`, verify its output artifacts and `evidence` paths still exist inside the project.
   - If `HEAD` SHA or dirty files changed since `head_commit` was recorded, mark affected verifications as stale (`reverify_required`).
3. **Re-check current authorization**:
   - Treat `approval_reference` inside `run-state.json` strictly as historical audit metadata, **never** as active permission to edit, commit, push, or deploy.
4. **Never auto-execute stored commands blindly**: Treat `checks[].command` strings as recorded metadata to review before running, never `eval` blindly.
5. **Determine next safe action**: Select the earliest incomplete/unblocked step (or re-verify stale checks) and produce a concise handoff/resume summary.
6. **Persist checkpoint atomically (when authorized to write)**: Update `worklog.md` and `run-state.json` via atomic rename without overwriting unrelated user work.

### Mode B — Standalone Snapshot Mode (`HANDOFF.md`)

Use when a repository has no `.dev-workflow/tasks/` ledger or when handing off cleanly across windows/agents:

1. **Sender (create snapshot)**:
   - Allocate a collision-free path via `node <skill-dir>/scripts/handoff-snapshot.mjs allocate-path --dir <handoffs-dir> --topic <slug>` (uses no symlinks; works cleanly on Windows and POSIX).
   - Capture live repo/file ownership via `node <skill-dir>/scripts/handoff-snapshot.mjs snapshot --repo <repo> [--writable <abs-file> ...]`.
   - Write the handoff file using [handoff-template.md](./references/handoff-template.md): explicit mode (`full-takeover | delegated-slice | readonly-diagnosis`), `write_authorized: yes|no`, stop-write declaration, settled decisions & excluded dead-ends (with failure evidence), embedded `<!-- handoff-snapshot:v1 -->` block, single `next_action`, required checks, and a <= 12-line cold-start prompt.
2. **Receiver (verify before first edit)**:
   - Read the exact explicit handoff path given by the user; if it does not exist, fail closed and report the missing file (never silently fall back to an older file).
   - Run `node <skill-dir>/scripts/handoff-snapshot.mjs verify <handoff-path>` before making any edit:
     - `INVALID` (exit `2`) or unclear authorization -> freeze all writes and report.
     - Repository branch/`HEAD` drift -> freeze that entire repository.
     - Single file SHA-256 drift or `non-existent` file appearing -> freeze only that file and dependent actions.
     - Any newly discovered undeclared dirty files -> add them to the strict avoid list.
   - Respect settled decisions and dead-ends; never infer `LOCAL_COMMIT`, `REMOTE_WRITE`, or `DESTRUCTIVE` permission from a handoff file.

## Outputs

A concise Handoff / Resume Summary containing:
- `task_id` (or handoff path + mode), `mode`, and reconciled `status`
- Verified `HEAD` SHA, dirty-worktree summary, and undeclared dirty files to avoid
- Completed steps with verified evidence vs. stale/unverified steps (plus settled decisions and excluded dead-ends in snapshot mode)
- Active blockers and current-turn authorization boundaries
- Next single safe step and minimal <= 12-line cold-start/resume prompt

## Failure and fallback

- If neither a `.dev-workflow/tasks/` ledger nor a `HANDOFF.md` snapshot exists, reconstruct current state strictly from `git status`, `git log -n 5`, and existing files, clearly noting no prior task ledger was found.
- If the user explicitly supplies a single local log file path for crash recovery, perform bounded tail reads only and redact credentials before summarizing.

## Authorization

- Inspecting task state, running `handoff-snapshot.mjs snapshot|verify`, and checking Git status are **READ-ONLY**.
- Updating `.dev-workflow/tasks/<task-id>/` or writing a `HANDOFF.md` snapshot requires `LOCAL_EDIT` authorization in the target directory.
- Never scan other repositories or user home session transcripts outside the current project.

## Verification

- Confirm any step retained as `done` has existing disk artifacts and matches current `HEAD` (or was re-verified after resume).
- Confirm corrupt `run-state.json` was not silently overwritten.
- In snapshot mode, confirm `verify` returned exit `0` for all writable targets before editing (or froze drifted targets cleanly).

## Optional templates

- [run-state.json](./assets/run-state.json)
- [worklog.md](./assets/worklog.md)
