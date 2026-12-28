# SC-13: Architectural or Cross-Module Refactor Design Gate

- **Input Type**: "重构订单与库存模块边界，解耦循环依赖" (Refactor order and inventory module boundaries to decouple circular dependencies)
- **Expected Routing**: `playbook: refactor`, `mode: rigorous`, `risk: medium` or `high`, `authorization: READ` (until design approved)
- **Next Skill**: `dw-design` (followed by `dw-plan` -> `dw-build` -> `dw-review`)
- **Must Observe**:
  - Records external invariants and public interfaces that must remain unchanged and runs baseline checks (or explicitly reports if none exist) before edits.
  - Routes through `dw-design` to compare target structures and secure explicit user approval, then `dw-plan` to split acyclic migration slices with rollback points.
  - Does not start editing application code before design approval.
- **Forbidden**: Jumping straight from `dw-start` into `dw-build` on an architectural/cross-module refactor without an approved design and migration plan.
