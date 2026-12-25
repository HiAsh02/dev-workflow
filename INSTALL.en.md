# Install, upgrade and roll back

[简体中文](./INSTALL.md) · [Home](./README.en.md)

## Instructions for the installing agent

1. **Inspect first.** Use host help, official documentation or existing configuration to verify native Skills support, project and user paths and refresh behavior. Confirm language and scope. Never assume global write access. Stop before writing if the host is unknown, requires more permissions or only accepts plugins.
2. **Pin the source.** Record repository URL, SHA, VERSION, language and scope. Select `skills/` for English or `locales/zh-CN/skills/` for Chinese. Match the [eight names](./README.en.md) to directories and SKILL.md names. Inspect scripts and links. Reject path escapes, symlinks and untrusted scripts. Neither npm nor the handoff script is needed for installation.
3. **Preview.** List sources, destinations and duplicates across scopes. Identify shared roots, legacy records and user edits. Explain additions, replacements and removals. Stop for unresolved conflicts or unauthorized overwrites or deletes. Back up files, registration and receipts outside the destination.
4. **Install.** Prefer a verified native mechanism. For directory discovery, stage all eight complete `dw-*` directories first. Keep `references/`, `assets/`, `scripts/` and filenames intact. Write only to the authorized target. Preserve permissions, routing and ledger fields. Enable one language per scope. Obtain approval before building a wrapper outside this repository. Keep the [MIT notice](./LICENSE) with copies.
5. **Verify.** Compare file SHA-256 hashes. Refresh the host and check all eight names in a new session. Read dw-start routing and seven playbooks, the dw-review template and the dw-handoff template. Try “Use dw-start to analyze this project read-only. No edits or commits.” Report file integrity, discovery, invocation and script support separately. Mark untested capabilities explicitly. Check a second project for user scope.
6. **Track and roll back.** Use host receipts or record source, version, paths and hashes in an authorized location. Compare the previous source, local files and new source before updates. Replace only owned, unchanged files. On failure restore registration and revert only this operation, preserving subsequent user edits. Uninstall only verified owned files with no remaining consumers. Never remove the entire Skills root.

## Migrating from 0.1.0

Working standalone copies need no immediate reinstall. Inspect each device before upgrading. Do not point the legacy CLI at 0.2.0.

- **Legacy CLI.** Inspect `.dev-workflow/installs/` under the scope root. For interrupted transactions start with the old `recover --dry-run`. Keep the original installer or check out the [legacy baseline](https://github.com/HiAsh02/dev-workflow/tree/c166ac362af051218fbd73f6d3f52b341870ff1b) separately. Prefer the exact original revision if known. Run these read-only examples from the legacy checkout, substituting the actual project and host.

```sh
node bin/dev-workflow.mjs list --scope project --target /path/to/project
node bin/dev-workflow.mjs uninstall --host codex --scope project --target /path/to/project --dry-run
```

Review the preview and backup. Use the old manager to uninstall only with explicit permission. For shared destinations, partial removal, local changes or unclear ownership, preserve files and resolve individually. Never delete receipts manually or force overwrites. After clearing conflicts, follow the steps above. **Preserve `.dev-workflow/tasks/` and HANDOFF.md**. The ledger remains schema v1.
- **Manual copies.** Verify ownership against the original commit or report differences if provenance is missing. Update custom references to templates now under each skill’s assets.
- **Symlinks, auto-sync, manifest or package registration.** Pause sync and pin the old revision before pulling. This version omits plugin.json, host package registration and ZIPs. Verify the new mechanism in isolation before switching. Existing uploaded plugins can stay in place. Avoid duplicate local copies.
