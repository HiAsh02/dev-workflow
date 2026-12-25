---
name: dw-handoff
description: >-
  跨会话或跨 Agent 恢复和交接工程任务，核对磁盘任务账本（run-state.json、worklog.md）
  与实际 Git 状态、HEAD SHA 和证据文件。绝不将历史批准视为长期有效的提交或远程写入权限。
license: MIT
---

# dw-handoff

## 目的

基于已验证的磁盘和 Git 状态，而非过期的聊天总结，准确恢复会话并跨 Agent 交接，避免重复执行工作。

## 适用场景

- 上下文压缩、会话重启或切换编码 Agent 后恢复中断任务。
- 在未完成的会话结束前编写检查点、复盘或交接说明。

## 不适用场景

- 不需要跨会话状态的全新 `quick` 单轮任务。
- 编造缺失的测试证据，或从前几轮推断远程发布批准。

## 输入

- 已存在的 `.dev-workflow/tasks/<task-id>/run-state.json`、`worklog.md` 和（存在时的）`spec.md`，**或**独立的 `HANDOFF.md` 快照（参见 [handoff-template.md](./references/handoff-template.md)）。
- 实时只读 Git 状态（`git status`、`git rev-parse HEAD`、`git diff`）。
- 当前用户指令与本轮授权级别。

## 能力要求

- 可在不同 Agent 之间工作，无须扫描无关项目或私有会话历史。
- 严格校验 `run-state.json`，将文件系统与 Git 的真实状态置于聊天笔记之上。
- 内置零依赖跨平台快照脚本（[handoff-snapshot.mjs](./scripts/handoff-snapshot.mjs)，Node.js >= 22），支持尚未维护 `.dev-workflow/tasks/` 账本的仓库。

## 执行步骤

### 模式 A — 任务账本模式（`.dev-workflow/tasks/<task-id>/`）

1. **定位并验证账本**：
   - 如果存在，读取 `.dev-workflow/tasks/<task-id>/run-state.json` 和 `worklog.md`。
   - 如果 `run-state.json` 格式错误或无法通过 Schema 校验，**立即停止**，将状态标记为 `blocked`，完整保留文件用于排查并报告确切解析或 Schema 错误。
2. **与实时仓库状态核对**：
   - 执行只读 `git status --short --branch` 和 `git rev-parse HEAD`。
   - 对每个标记为 `done` 的步骤，验证其输出产物及 `evidence` 路径仍存在且位于项目内。
   - 如果自记录 `head_commit` 以来 HEAD SHA 或脏文件发生变化，将受影响的验证标记 `reverify_required`。
3. **重新检查当前授权**：`run-state.json` 中的 `approval_reference` 仅作为历史审计信息，**绝不能**视为当前编辑、提交、推送或部署权限。
4. **不得盲目自动执行存储的命令**：`checks[].command` 是待审查的历史记录，不得直接 `eval`。
5. **确定下一个安全动作**：选择最早未完成且未阻塞的步骤（或重验失效检查），输出简洁的交接/恢复摘要。
6. **获写入授权时原子保存检查点**：通过原子重命名更新 `worklog.md` 和 `run-state.json`，不得覆盖无关的用户工作。

### 模式 B — 独立快照模式（`HANDOFF.md`）

适用于未维护 `.dev-workflow/tasks/` 账本的仓库，或需要跨窗口/跨端干净交接的场景：

1. **发送端（生成快照）**：
   - 通过 `node <skill-dir>/scripts/handoff-snapshot.mjs allocate-path --dir <handoffs-dir> --topic <slug>` 分配不冲突路径（不使用符号链接，兼容 Windows 与 POSIX）。
   - 通过 `node <skill-dir>/scripts/handoff-snapshot.mjs snapshot --repo <repo> [--writable <abs-file> ...]` 采集实时仓库与文件写归属快照。
   - 按 [handoff-template.md](./references/handoff-template.md) 写入交接文件：显式模式（`full-takeover | delegated-slice | readonly-diagnosis`）、`write_authorized: yes|no`、发送端停写声明、已对齐定案与已排除死胡同双栏（附失败证据）、内嵌 `<!-- handoff-snapshot:v1 -->` 块、唯一 `next_action`、必跑验证与 ≤12 行冷启动 Prompt。
2. **接收端（首改前必验）**：
   - 严格读取用户给出的显式交接文件路径；不存在直接报错停止，**严禁静默回退读取旧文件**。
   - 修改任何文件前先执行 `node <skill-dir>/scripts/handoff-snapshot.mjs verify <handoff-path>`：
     - `INVALID`（退出码 `2`）或授权不明 → 冻结全部写入并报告。
     - 仓库分支/`HEAD` 漂移 → 冻结对应整仓。
     - 单文件 SHA-256 漂移或 `non-existent` 文件突然出现 → 仅冻结该文件及依赖操作。
     - 新出现的未声明脏文件 → 自动加入严格避让清单。
   - 尊重定案与死胡同；绝不从交接文档推断 `LOCAL_COMMIT`、`REMOTE_WRITE` 或 `DESTRUCTIVE` 权限。

## 输出

简明的交接/恢复摘要，包含：

- `task_id`（或交接文件路径与模式）、`mode` 和经过核对的 `status`。
- 已验证的 HEAD SHA、脏工作区摘要与未声明脏文件避让清单。
- 有有效证据的已完成步骤，与证据失效或未验证步骤（快照模式另附定案与死胡同双栏）。
- 活动阻塞项及当前授权边界。
- 下一个安全步骤及 ≤12 行最小冷启动/恢复提示词。

## 失败处理与降级策略

- 既没有 `.dev-workflow/tasks/` 账本也没有 `HANDOFF.md` 快照时，仅根据 `git status`、`git log -n 5` 和现有文件重建当前状态，并明确说明未找到历史任务账本。
- 若用户显式提供了单个本地日志文件路径用于崩溃恢复，仅做有界尾部读取，并在总结前脱敏凭据。

## 授权

- 检查任务状态、执行 `handoff-snapshot.mjs snapshot|verify` 及查看 Git 状态是**只读（READ-ONLY）**操作。
- 更新项目工作区的 `.dev-workflow/tasks/<task-id>/` 或落盘 `HANDOFF.md` 需要目标目录的 `LOCAL_EDIT` 授权。
- 不得扫描当前项目之外的仓库或用户主目录中的会话记录。

## 验证

- 确认保留为 `done` 的步骤仍有磁盘产物，且与当前 HEAD 一致（或在恢复后重新完成验证）。
- 确认损坏的 `run-state.json` 没有被默默覆盖。
- 快照模式下，确认编辑前 `verify` 已对所有拟写目标返回退出码 `0`（或已对漂移目标执行分层冻结）。

## 可选模板

- [run-state.json](./assets/run-state.json)
- [worklog.md](./assets/worklog.md)
