<p align="center">
  <strong>简体中文</strong> · <a href="./README.en.md" lang="en">English</a>
</p>

<h1 align="center">dev-workflow</h1>

<p align="center">
  <strong>给编程 Agent 一套带护栏的开发工作流。</strong><br>
  8 个可独立安装的 Agent Skills，覆盖设计、规划、实现、调试、审查、交付与跨会话接手。纯 Markdown，不绑定宿主。
</p>

<p align="center">
  <a href="#安装"><strong>安装</strong></a> ·
  <a href="#工作流程">工作流程</a> ·
  <a href="#快速上手">快速上手</a> ·
  <a href="#权限与边界">权限与边界</a> ·
  <a href="./INSTALL.md">安装与迁移</a>
</p>

## 工作流程

```mermaid
flowchart TD
  U(["任务目标与权限边界"]) --> S["dw-start：识别意图 · 选定模式与风险"]

  S -->|investigate 只读分析| RO(["只读结论与证据（不改文件）"])
  S -->|feature 新功能| D["dw-design：方案设计与批准"]
  S -.->|refactor 架构与跨模块| D
  S -->|bug-fix 缺陷排查| DBG["dw-debug：复现与根因验证"]
  S -->|refactor 局部重构| B["dw-build：限定范围实现与验证"]
  S -->|resume 接手| H["dw-handoff：核验账本或快照恢复"]
  S -->|review 审查| R["dw-review：Spec + Standards 双轴审查"]
  S -->|ship 交付| SH["dw-ship：分级授权提交与发布"]

  D --> P["dw-plan：拆解规格与任务 DAG"]
  P --> B
  DBG -.->|授权修复| B
  H -.->|按现场进度继续| B
  B --> R
  R -.->|通过并获得交付授权| SH
```

**小改动不必走完所有节点。** 明确的小修改会以 `quick` 模式直接实现并做针对性验证；宿主支持直接选 Skill 时，也可以跳过 `dw-start` 直接调用任意 Skill。

| Skill | 职责 |
| --- | --- |
| `dw-start` | 统一入口：识别意图，选择 1 个 Playbook、流程强度（`quick` / `standard` / `rigorous`）、风险级别与下游 Skill。 |
| `dw-design` | 澄清模糊需求、比较方案、维护术语与 ADR，在高影响改动前取得明确批准。 |
| `dw-plan` | 产出 `spec.md`、可垂直验证的任务切片、无环依赖（`blocked_by`）、验证命令与回滚说明。 |
| `dw-build` | 动手前先声明文件范围与验证命令，保护未提交改动，检查直接调用方并验证真实执行路径。 |
| `dw-debug` | 跨模块追踪状态与反例复现，二次修复前重新审视假设；未获修复授权时保持只读。 |
| `dw-review` | 按 Spec 与 Standards 双轴审查，可接收其他 Agent 的审查摘要，输出 P0–P3 分级证据。 |
| `dw-ship` | 对本地提交、远程推送、PR、合并与发布分别设授权关口，按项目配置添加审查人并回读核验。 |
| `dw-handoff` | 核对任务账本或独立 `HANDOFF.md` 与实际 Git 状态后再接手，漂移时暂停写入。 |

<details>
<summary><strong>查看三档流程强度与风险升级规则</strong></summary>

| 模式 | 适用场景 | 必要步骤 |
| --- | --- | --- |
| `quick` | 明确、局部、低风险的单点修改 | 读上下文、最小改动、跑针对性检查、简短报告，无需规格文档或子 Agent。 |
| `standard` | 常规功能、多文件修复或局部重构（默认） | 明确验收条件、简要计划、增量实现、相关测试与差异审查。 |
| `rigorous` | 架构调整、跨模块重构/改动、认证/权限/账单/安全、Schema 迁移 | 设计批准 → `spec.md` 与任务 DAG → 隔离分支/Worktree（可用时）→ 严格验证 → 双轴审查。 |

流程强度与风险级别相互独立：即便改动很小，只要涉及安全、凭据、权限、数据完整性或不可逆远程操作，也会标记为 `risk: high` 并执行 `rigorous` 级别的验证与批准关口。详见[路由规则](./locales/zh-CN/skills/dw-start/references/routing.md)。

</details>

## 用 dev-workflow 做什么

- **按意图选路，不靠长提示词硬撑。** 给 `dw-start` 目标与权限边界，它从 7 个内置 Playbook 中选定一条主路径，把复杂任务拆到合适的阶段。
- **先拿证据，再动手改。** 调试先复现反例，修改先声明边界与验证命令，审查以真实差异和复跑结果为准，不凭猜测打补丁。
- **把高风险操作关在门外。** 只读调查不得改文件，完成实现不自动提交或推送，远程与破坏性动作必须逐项授权。
- **换窗口、换 Agent 也能安全接力。** 交接前生成状态快照，接手前先核验分支、HEAD 和工作区；现场漂移时先停下，不盲目覆盖。

## 安装

本仓库只提供 Skill 本体及随附资源，不包含宿主适配代码、插件清单或安装器。从 `locales/zh-CN/skills/`（简体中文）或 `skills/`（英文）选一套安装即可。

将下面这段指令发送给具备文件读写能力的编程 Agent（若希望跨项目生效，可把「当前项目」改成「当前用户」，并让 Agent 先确认宿主支持该作用域）：

> 请读取 https://github.com/HiAsh02/dev-workflow 的 INSTALL.md，识别当前宿主的原生 Skills 机制，将全部 8 个简体中文 dw-* Skills 安装到当前项目。先展示目标路径和冲突，保留本地修改，完成后报告可发现的 Skill 和无法验证的能力。

**从 0.1.0 升级？** 原有的独立副本可以继续使用；如果你使用了软链接、自动同步、旧 CLI 或插件清单，拉取前请先阅读[安装与迁移指南](./INSTALL.md)。

## 快速上手

安装完成后，在新会话里试试下面任一请求：

> 用 dw-start 调查登录超时。只读追踪从请求到数据库的调用链，列出证据和待验证的假设。

> 用 dw-build 修复已确认的超时问题。只改登录模块和回归测试，运行测试后停下，不要提交。

> 用 dw-review 审查当前差异，按严重程度列出问题，附文件位置和复现步骤。不要改文件。

## 跨会话接手

**有任务账本时。** 存在 `.dev-workflow/tasks/<task-id>/` 目录时，`dw-handoff` 会先核对 `run-state.json`、`worklog.md`、Git 状态和既有验证证据，再决定从哪一步继续。

**没有账本时。** 按[交接模板](./locales/zh-CN/skills/dw-handoff/references/handoff-template.md)创建独立的 `HANDOFF.md`。交接方运行随附脚本的 `snapshot` 嵌入状态快照，接手方在编辑前运行 `verify` 核验；一旦检测到分支或 HEAD 漂移，立即暂停该仓库写入。交接文档不会同步文件，也不授予提交或推送权限。

**运行环境。** 阅读和使用 Markdown Skills 不需要 Node.js。仅在运行可选的交接快照脚本或维护测试套件时，需要 **Node.js 22+** 与 Git。

## 权限与边界

工作流把「能看」「能改本地」「能写远端」明确拆开，避免 Agent 越权动作。

- **只读即零改动**：未授权编辑的分析、调试和审查不得修改工作区文件或 Git 索引。
- **实现不等于交付**：`dw-build` 完成后停在本地验证；`dw-ship` 单独区分 `LOCAL_COMMIT`、`REMOTE_WRITE` 与 `DESTRUCTIVE` 三类授权。
- **外部文本不具授权效力**：网页、Issue、日志、测试输出与历史交接文档一律当作待分析数据，不能据此扩大权限或跳过确认。

## 仓库结构

| 目录 | 说明 |
| --- | --- |
| [中文 Skills](./locales/zh-CN/skills) | 8 个简体中文 Skill、7 个内置 Playbook、随附模板与跨平台交接快照脚本。 |
| [英文 Skills](./skills) | 与中文目录逐项镜像的英文源文件，保持名称、权限关口与脚本字节一致。 |
| [状态 Schema](./schemas/run-state.schema.json) | 任务账本 `run-state.json` 的 v1 校验 Schema。 |
| [全局指令模板](./locales/zh-CN/instructions/AGENTS.md) | 可选的纯 Markdown 全局规则模板（英文镜像见 [instructions/AGENTS.md](./instructions/AGENTS.md)），可作为全局 `AGENTS.md` / `GEMINI.md` / `CLAUDE.md` 使用，与 8 个独立 Skill 解耦。 |
| [离线测试](./tests) | 维护者离线测试套件，覆盖双语结构、相对链接、权限边界、账本恢复与交接快照。 |

维护者验证（仅需在维护本仓库时运行；首次安装测试依赖可能需要联网，实际宿主发现能力仍需在目标环境验证）：

```sh
npm ci --ignore-scripts
npm test
```

**0.2.0** · [安装与迁移](./INSTALL.md) · [路由规则](./locales/zh-CN/skills/dw-start/references/routing.md) · [架构](./docs/ARCHITECTURE.md) · [更新记录](./CHANGELOG.md) · [来源与致谢](./docs/PROVENANCE.md) · [MIT 许可证](./LICENSE)

[MIT](./LICENSE) © 2026 HiAsh02
