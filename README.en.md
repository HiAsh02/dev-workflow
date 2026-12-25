# dev-workflow

[简体中文](./README.md) · **English**

Eight portable Agent Skills for design, implementation, debugging, review, delivery and session handoff. Give `dw-start` a goal and permission boundaries to select the next step.

Current release status: `0.1.0` (`Beta / Partial` cross-host verification; public source does not imply a published GitHub Release — see [COMPATIBILITY.md](./docs/COMPATIBILITY.md))

## Quick start

Already installed? Try one of these prompts in a fresh session. If your host supports direct invocation, you can select a skill yourself.

> Use dw-start to investigate login timeouts. Trace the request to the database, report evidence and open hypotheses, and keep the investigation read-only.

> Use dw-build to fix the confirmed timeout. Edit only the login module and regression tests. Run tests and stop before committing.

> Use dw-review to review the current diff. Rank findings by severity with file locations and reproduction steps. Do not edit files.

### Install in a Codex project

The source installer requires Node.js 22 or later. Replace `/path/to/your-project` with an existing project. Inspect the host and preview the file changes first.

```bash
git clone https://github.com/HiAsh02/dev-workflow.git
cd dev-workflow
node bin/dev-workflow.mjs doctor --host all
node bin/dev-workflow.mjs install --host codex --language en --target /path/to/your-project --dry-run
```

After reviewing the preview, install into the project’s `.agents/skills/` and list the recorded installation. Replace `en` with `zh-CN` for Simplified Chinese.

```bash
node bin/dev-workflow.mjs install --host codex --language en --target /path/to/your-project
node bin/dev-workflow.mjs list --target /path/to/your-project
```

Refresh the host or open a new session and check for the eight skills below. Non-interactive installation requires an explicit language. The repository opens in Chinese. English sources remain in `skills/` with Chinese mirrors in `locales/zh-CN/skills/`.

### Using a distribution bundle

Use the maintainer commands below to build a single-language ZIP and follow its README. Copy complete skill directories, including `references/` and `scripts/`. Avoid loading a plugin alongside local copies of the same skills.

## Key Principles

- **Single source of truth**: 8 core skills (`dw-start`, `dw-design`, `dw-plan`, `dw-build`, `dw-debug`, `dw-review`, `dw-ship`, `dw-handoff`) + 7 internal playbooks under `skills/dw-start/references/playbooks/`.
- **Three workflow intensities**: `quick`, `standard` (default), and `rigorous`, decoupled from risk escalation so small high-risk changes still enforce strict verification.
- **Explicit authorization gates**: Read-only investigation makes zero edits; implementation does not imply commit/push; `dw-ship` separates `LOCAL_COMMIT`, `REMOTE_WRITE`, and `DESTRUCTIVE` approvals.

- **Runtime**: Reading Markdown requires no Node.js. Use Node.js 22 or later for the installer, maintainer tools and optional snapshot helper.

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

## Host Compatibility (Verified Scope)

These results cover the versions tested at the time. Live invocation of the latest bilingual bundles remains only partially verified.

- **OpenAI Codex (`codex-cli 0.144.5`)**: `PASS` (8/8 lifecycle dimensions) — project-local `.agents/skills/` install/adopt/conflict/shared-root uninstall, live 8-skill auto-discovery, and 6/8 skills live-invoked across isolated behavioral evals (`dw-start`, `dw-build`, `dw-debug`, `dw-review`, `dw-handoff`, `dw-ship`; `dw-design`/`dw-plan` discovered & static-checked only).
- **Pi Coding Agent (`pi 1.5.2`)**: `PASS` (8/8 lifecycle dimensions) — `.pi/skills/` install, local Pi package (`pi install <path> -l --approve` / `pi list --approve` / `pi remove`), live 8-skill auto-discovery, and 6/8 skills live-invoked across isolated behavioral evals (`dw-start`, `dw-build`, `dw-debug`, `dw-review`, `dw-handoff`, `dw-ship`; `dw-design`/`dw-plan` discovered & static-checked only).
- **xAI Grok Build CLI (`grok 1.0.52`)**: `PARTIAL` — `grok plugin validate`, `grok plugin install --trust`, and `grok inspect --json` discovery of all 8 `dw-*` skills verified (note: untrusted project directories skip project skills until trusted); live LLM `invoke` is `BLOCKED` (`You are not authenticated.`). Distinct from `grok-bot`.
- **Google Antigravity (`44.9.1`)**: `PARTIAL` — passive version probe, `.agents/plugins/dev-workflow/` plugin install, and live Antigravity Language Server `GetAllPlugins` 8-skill discovery verified; live GUI/IDE `invoke` `NOT_TESTED`.

Full evidence matrices live in [docs/COMPATIBILITY.md](./docs/COMPATIBILITY.md). Cross-platform CI ([`.github/workflows/validate.yml`](./.github/workflows/validate.yml)) runs the full validation and packaging suite on `ubuntu-latest` and `windows-latest`.

## Update, recovery and removal

Updates preserve the installed language. To switch, specify `--language en` or `--language zh-CN`.

```bash
node bin/dev-workflow.mjs update --host codex --target /path/to/your-project
```

Preview recovery after an interrupted install.

```bash
node bin/dev-workflow.mjs recover --target /path/to/your-project --dry-run
```

Run only to remove the installation.

```bash
node bin/dev-workflow.mjs uninstall --host codex --target /path/to/your-project
```

**Bilingual & Hardening Guarantees:**
- **Single enabled language per target**: Installing `en` or `zh-CN` populates the host's canonical `skills/dw-*/SKILL.md` path without duplicate skill directories. Cross-host shared targets (e.g., `codex` + `grok-build` on `.agents/skills/`) refuse mixing languages (`CONFLICT` even with `--upgrade-shared`); uninstall existing consumers before reinstalling another language.
- **Plan-to-Apply CAS (`PLAN_STALE`)**: `apply` re-verifies primary and sibling ownership ledger snapshots inside `.apply.lock` before creating any WAL journal or writing target files.
- **Fail-closed WAL recovery & partial-uninstall reporting**: WAL v2 records transaction ID, `language`, `package_digest`, verified `source_manifest` (for custom/legacy sources), and before/after SHA-256 checksums. Ambiguous `pending` mutations, post-crash user edits, unoriginated journals, or WAL/ledger language mismatches refuse automatic overwrite and retain backups/journal for manual inspection. Legacy ledgers without `source_manifest` report `partial_uninstall`, `remaining_owned_files`, and `manual_remediation`. Do not pass `--force-unlock` while a known writer is active.

Installing into `--scope user` requires explicit `--confirm-user`. Preexisting byte-identical unowned files are skipped for ownership (`preexisting_identical_unowned`) and preserved on `uninstall` unless `--adopt` is passed explicitly; shared directories retain files still referenced by sibling install ledgers during single-host uninstall. Native host commands verified in isolated sandboxes:
- Grok Build CLI: `grok plugin validate /path/to/dev-workflow` (or `dist/dev-workflow-<version>-<en|zh-CN>`) and `grok plugin install /path/to/bundle --trust`
- Pi Agent: `pi install /path/to/dev-workflow -l` reads root `package.json`'s `pi.skills` (`./skills`, English). Use `node bin/dev-workflow.mjs install --host pi --language zh-CN --target <repo>` to install Simplified Chinese into `.pi/skills/`.

## Maintainer Checks & Packaging

Tests are organized by verification tier (`contract-static`, `installer-integration`, and `agent-behavior-eval`):

```bash
npm ci
npm run validate          # contract-static: manifests, schemas, skills, links
npm test                  # contract-static + installer-integration (contract + install + ownership safety)
npm run test:safety       # installer-integration + recovery/permission/containment boundaries
npm run test:scenario     # contract-static: SC-01..SC-12 specs & fixture smoke tests
npm run test:eval         # agent-behavior-eval (offline deterministic sandbox & REG-EVAL-01 harness)
npm run pack              # build deterministic en & zh-CN bundles + ZIPs in dist/
npm run verify:dist       # verify extracted trees, ZIP entries, skills, and SHA-256 sync for en & zh-CN
```

For interactive live LLM behavioral evals (`codex`, `pi`), maintainers can run `npm run eval:live` (`scripts/run-live-evals.mjs`). Note that `pack` and `verify:dist` use a `scanSensitiveArtifacts` check as a deterministic regex/size pre-flight guard rather than semantic DLP; see [Security & Supply Chain](./docs/SECURITY.md) for the complete trust model.

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Compatibility Overview](./docs/COMPATIBILITY.md)
- [Security & Supply Chain](./docs/SECURITY.md)
- [Provenance & Upstream Attribution](./docs/PROVENANCE.md)
- [Release Checklist](./docs/release-checklist.md)
