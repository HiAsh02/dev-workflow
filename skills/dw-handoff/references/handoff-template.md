# Handoff Snapshot (`<topic>`)

## 1. Metadata & Authorization Boundary

- **Mode**: `full-takeover | delegated-slice | readonly-diagnosis`
- **write_authorized**: `no` (`yes | no` — never infer commit, push, PR, or deploy permission from handoff notes)
- **Active Context / Anchors**: `<branch / PR / spec path / active review ID, or none>`
- **Sender Stop-Write Declaration**: `<exact files/repos the sender has stopped editing>`

## 2. Settled Decisions & Excluded Dead-Ends

### Settled Decisions (Do Not Reopen Without Trigger)
- `<decision>` — **Reopen only if**: `<condition>`

### Excluded Dead-Ends (Evidence Observed)
- `<attempted path>` — **Failed because**: `<observed error / evidence>` → **Direction**: `<correct direction>`

## 3. Ownership Snapshot & Avoidance List

<!-- Embed exact stdout of: node <skill-dir>/scripts/handoff-snapshot.mjs snapshot --repo <repo> [--writable <abs-file> ...] -->

<!-- handoff-snapshot:v1 -->
### Repositories
| Repo | Branch | HEAD | Worktree |
|---|---|---|---|
| `<abs-repo-path>` | `<branch>` | `<40-char-head-sha>` | `clean` |

### Writable Ownership
| File | Repo | SHA-256 | Intent |
|---|---|---|---|
| _(none)_ | `-` | `-` | `-` |

### Undeclared Dirty Files (Avoid)
- _(none)_
<!-- /handoff-snapshot -->

- **Read-Only References**: `<abs paths>`
- **Strict Avoid List**: Never edit, format, stage, or revert undeclared dirty files listed above.

## 4. Progress & Single `next_action`

- **Completed (Verified)**: `<bullet list with exact evidence>`
- **Current Blocker / Gap**: `<none or exact gap>`
- **Single `next_action`**: `<exact first concrete step for receiver>`

## 5. Verification & Cold-Start Prompt

- **Checks Run**: `<command>` → exit `<code>` (`<summary>`)
- **Required Receiver Checks**: `<exact commands to run after edits>`

### Cold-Start Prompt (<= 12 lines)

```text
<Short Topic Title>
1. Read exact handoff file: <abs-handoff-path> (fail closed if missing; do NOT fall back to older files).
2. Before any edit, run: node <skill-dir>/scripts/handoff-snapshot.mjs verify <abs-handoff-path>
   - INVALID (rc=2) or unclear auth -> freeze all writes and report.
   - Repo drift -> freeze that repo. File drift -> freeze that file only. Avoid all undeclared dirty files.
3. Respect settled decisions and excluded dead-ends listed in Section 2.
4. Proceed with `next_action` only if `write_authorized: yes` and current-turn authorization permits it.
5. Run required verification commands before reporting completion.
```
