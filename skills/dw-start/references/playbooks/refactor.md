# Playbook: refactor

## Trigger
User requests structural cleanup, simplification, or module/architecture reorganization while preserving external behavior.

## Preconditions
- Existing behavior and invariants are identifiable.
- `LOCAL_EDIT` authorization is present (or the request starts in read-only `dw-design` / `dw-plan` pending user approval).

## Ordered steps
1. Record external invariants, public interfaces, and behavioral boundaries that must remain unchanged.
2. Run existing baseline tests/checks before touching any code (or state explicitly if no tests exist).
3. Route by scope and intensity mode:
   - **Localized refactor (`quick` / scoped `standard`)**: clear goal confined to local modules with no architectural tradeoffs -> declare file boundaries and proceed directly to `dw-build`.
   - **Architectural, cross-module, or `rigorous` refactor** (multiple viable target structures, multi-step migration order, shared-state/boundary reorganization, or changes touching public APIs/schemas): run `dw-design` to align target structure, preserved invariants, alternatives, and approval -> run `dw-plan` to produce `spec.md` and acyclic vertical migration slices with rollback points -> proceed to `dw-build`.
4. Apply minimal, incremental structural edits via `dw-build` without changing unrelated code or user WIP, keeping baseline checks green between slices.
5. Re-run the exact baseline checks plus any targeted regression checks after the final edit.
6. Run `dw-review` to confirm no unintended behavioral drift.

## Evidence
- Baseline command results before refactor, design approval and slice plan (when architectural/cross-module), diff summary, and re-run command results after final edit.

## Failure / Stop
- Stop if baseline tests already fail or cannot run; report baseline failures separately from refactor work.
- Do not jump straight into `dw-build` on cross-module, architectural, or `rigorous` refactors before design approval and a migration plan.
- Abort and ask before changing public APIs, persistence schemas, or external contracts.
