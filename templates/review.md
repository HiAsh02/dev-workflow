# Code Review Report

- **Target / Baseline**: `<base_sha..head_sha or working tree>`
- **Mode / Risk**: `quick | standard | rigorous` / `low | medium | high`
- **Verdict**: `PASS | CHANGES_REQUESTED | BLOCKED`

## 1. Spec Axis (Requirements & Acceptance)

- **Spec Source**: `<spec path or user prompt>`
- **Coverage**: <Met vs. missing acceptance items or scope drift>

## 2. Standards Axis (Correctness, Security, Maintainability)

- **Seam Check**: <Direct callers, consumers, wrappers, persistence/recovery paths inspected>
- **Verification Check**: <Whether tests hit the real changed path, avoided mocked decisions, and proved failure-before / pass-after for bug fixes>
- <Observations on error handling, edge cases, safety, and maintainability>

## 3. Findings

Severity mapping: `critical (P0)` / `major (P1)` block merge & release; `minor (P2)` fix or record explicit risk acceptance; `info (P3)` optional.

| Severity | Location | Finding & Mechanism | Evidence Status | Blocking |
|---|---|---|---|---|
| `major (P1)` | `path/file.ext:10` | ... | `verified` / `unverified` | `yes` |

## 4. Verification Commands Executed

| Command | Exit Code | Outcome Summary |
|---|---|---|
| `...` | `0` | ... |

## 5. Unverified Gaps

- <Any checks not run and why>
