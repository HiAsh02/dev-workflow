# dev-workflow

**简体中文** · [English](./README.en.md)

一套可在不同编程助手中使用的开发工作流。8 个 Agent Skills 覆盖需求设计、实施、调试、审查、交付和跨会话接手。给出目标和权限边界，`dw-start` 会根据任务选择下一步。

**0.2.0** · [安装与迁移](./INSTALL.md) · [更新记录](./CHANGELOG.md) · [MIT](./LICENSE)

## 快速开始

已安装？在新会话中试试下面任一请求。宿主支持直接选择 Skill 时，也可以跳过路由，直接调用对应的 Skill。

> 用 dw-start 调查登录超时。只读追踪从请求到数据库的调用链，列出证据和待验证的假设。

> 用 dw-build 修复已确认的超时问题。只改登录模块和回归测试，运行测试后停下，不要提交。

> 用 dw-review 审查当前差异，按严重程度列出问题，附文件位置和复现步骤。不要改文件。

### 首次安装

将下面的请求发送给支持文件操作的编程 Agent。若需要跨项目使用，可把“当前项目”改成“当前用户”，先确认宿主支持该作用域。

> 请读取 https://github.com/HiAsh02/dev-workflow 的 INSTALL.md，识别当前宿主的原生 Skills 机制，将全部 8 个简体中文 dw-* Skills 安装到当前项目。先展示目标路径和冲突，保留本地修改，完成后报告可发现的 Skill 和无法验证的能力。

仓库只提供 Skill 和随附资源。安装时从 `locales/zh-CN/skills/` 或 `skills/`（英文）选一套。宿主路径、注册和插件封装由安装方处理。没有原生支持时先说明限制。

旧版独立副本可继续使用。软链接、自动同步和直接加载旧插件清单的用户请在更新前阅读[迁移指南](./INSTALL.md)。

## 核心原则

- **单一真实来源**：8 个核心 Skill（`dw-start`、`dw-design`、`dw-plan`、`dw-build`、`dw-debug`、`dw-review`、`dw-ship`、`dw-handoff`）及位于 `skills/dw-start/references/playbooks/` 的 7 个内部 Playbook。
- **三档工作流强度**：`quick`、`standard`（默认）及 `rigorous`。流程强度与风险升级相互独立，小型但高风险的改动也必须执行严格验证。
- **明确授权关口**：只读调查不得修改文件；实现不等于允许提交或推送。`dw-ship` 区分 `LOCAL_COMMIT`、`REMOTE_WRITE` 和 `DESTRUCTIVE` 权限。
- **运行环境**：阅读 Markdown 无需 Node.js。维护测试和可选的交接快照脚本需要 Node.js 22 或更高版本。

## 核心 Skill

| Skill | 职责 |
|---|---|
| `dw-start` | 统一入口：识别意图，选择一个 Playbook、流程模式（`quick`/`standard`/`rigorous`）、风险级别与下游 Skill |
| `dw-design` | 澄清需求、比较方案、整理术语/ADR，在高影响编辑前确保设计得到批准 |
| `dw-plan` | 生成 `spec.md`、垂直任务切片、无环依赖（`blocked_by`）、验证命令和回滚说明 |
| `dw-build` | 先声明改动范围和验证命令，保护已有修改，检查调用方并验证真实执行路径 |
| `dw-debug` | 追踪跨模块状态，用反例或实测数据验证根因，第二次修复前重新检查假设 |
| `dw-review` | 可接收其他 Agent 的审查摘要，按 Spec 和 Standards 检查接口与验证证据，按 P0–P3 分级 |
| `dw-ship` | 分别确认提交、推送、PR、合并和发布权限，按项目配置添加审查人并回读核实 |
| `dw-handoff` | 通过任务账本或独立 HANDOFF.md 核验现场后恢复任务 |

## 跨会话接手

有 `.dev-workflow/tasks/<task-id>/` 时，先核对 `run-state.json`、`worklog.md`、Git 状态和验证证据。没有账本时，可按[交接模板](./locales/zh-CN/skills/dw-handoff/references/handoff-template.md)创建独立的 `HANDOFF.md`。

交接方用 `snapshot` 生成快照并嵌入交接文档。接手方需能访问相应仓库和文档，编辑前用 `verify` 核验指定文件。分支或 HEAD 漂移时暂停该仓库写入。交接文件不会同步工作区，也不会授予提交或推送权限。

## 维护与许可

[路由规则](./locales/zh-CN/skills/dw-start/references/routing.md) · [架构](./docs/ARCHITECTURE.md) · [来源与致谢](./docs/PROVENANCE.md)

仅维护者运行以下离线测试套件。首次安装测试依赖可能需要联网。测试覆盖双语目录、引用、权限、账本恢复和交接快照。实际宿主能否加载需在安装环境验证。

```sh
npm ci --ignore-scripts
npm test
```

[MIT](./LICENSE) © 2026 HiAsh02
