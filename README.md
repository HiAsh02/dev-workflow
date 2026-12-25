# dev-workflow

**简体中文** · [English](./README.en.md)

一套可在不同编程助手中使用的开发工作流。8 个 Agent Skills 覆盖需求设计、实施、调试、审查、交付和跨会话接手。给出目标和权限边界，`dw-start` 会根据任务选择下一步。

当前发布状态：`0.1.0`（跨宿主验证为 `Beta / Partial`；源码已公开不代表已经发布 GitHub Release；参见 [兼容性说明](./docs/COMPATIBILITY.md)）

## 快速开始

已安装？在新会话中试试下面任一请求。宿主支持直接选择 Skill 时，也可以跳过路由，直接调用对应的 Skill。

> 用 dw-start 调查登录超时。只读追踪从请求到数据库的调用链，列出证据和待验证的假设。

> 用 dw-build 修复已确认的超时问题。只改登录模块和回归测试，运行测试后停下，不要提交。

> 用 dw-review 审查当前差异，按严重程度列出问题，附文件位置和复现步骤。不要改文件。

### 在 Codex 项目中安装

源码安装器需要 Node.js 22 或更高版本。将 `/path/to/your-project` 替换为已有项目的路径。先检查宿主和计划写入的文件。

```bash
git clone https://github.com/HiAsh02/dev-workflow.git
cd dev-workflow
node bin/dev-workflow.mjs doctor --host all
node bin/dev-workflow.mjs install --host codex --language zh-CN --target /path/to/your-project --dry-run
```

确认预览后，运行以下命令写入项目的 `.agents/skills/` 并查看安装记录。英文版将 `zh-CN` 换为 `en`。

```bash
node bin/dev-workflow.mjs install --host codex --language zh-CN --target /path/to/your-project
node bin/dev-workflow.mjs list --target /path/to/your-project
```

刷新宿主或重开会话，确认能发现下表中的 8 个 Skill。非交互安装须显式指定语言。首页默认中文，英文源文件仍在 `skills/`，中文镜像在 `locales/zh-CN/skills/`。

### 使用分发包

从源码运行下方维护命令生成单语言 ZIP，按包内 README 安装。复制时保留完整的 Skill 目录，包括 `references/` 和 `scripts/`。同一项目避免同时加载插件和同名本地 Skill。

## 核心原则

- **单一真实来源**：8 个核心 Skill（`dw-start`、`dw-design`、`dw-plan`、`dw-build`、`dw-debug`、`dw-review`、`dw-ship`、`dw-handoff`）及位于 `skills/dw-start/references/playbooks/` 的 7 个内部 Playbook。
- **三档工作流强度**：`quick`、`standard`（默认）及 `rigorous`。流程强度与风险升级相互独立，小型但高风险的改动也必须执行严格验证。
- **明确授权关口**：只读调查不得修改文件；实现不等于允许提交或推送。`dw-ship` 区分 `LOCAL_COMMIT`、`REMOTE_WRITE` 和 `DESTRUCTIVE` 权限。

- **运行环境**：阅读 Markdown 无需 Node.js。安装器、维护工具和可选的交接快照脚本需要 Node.js 22 或更高版本。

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

## 宿主兼容性（已验证范围）

下列记录对应各宿主当时的测试版本，不能据此推断最新双语包已通过全部实时调用。

- **OpenAI Codex（`codex-cli 0.144.5`）**：`PASS`（生命周期 8/8 维度）——已验证项目级 `.agents/skills/` 安装、接管/冲突处理、共享根卸载、8 个 Skill 的自动发现；隔离行为实验中对其中 6 个 Skill 完成真实调用（`dw-start`、`dw-build`、`dw-debug`、`dw-review`、`dw-handoff`、`dw-ship`）。`dw-design` 和 `dw-plan` 仅完成发现与静态检查。
- **Pi Coding Agent（`pi 1.5.2`）**：`PASS`（生命周期 8/8 维度）——已验证 `.pi/skills/` 安装、本地 Pi 包（`pi install <path> -l --approve`、`pi list --approve`、`pi remove`）、8 个 Skill 自动发现，以及上述 6 个 Skill 的隔离真实调用；`dw-design` 和 `dw-plan` 仅发现与静态检查。
- **xAI Grok Build CLI（`grok 1.0.52`）**：`PARTIAL`——已验证 `grok plugin validate`、`grok plugin install --trust` 和 `grok inspect --json` 对 8 个 `dw-*` Skill 的发现；未受信任的项目目录在获得信任之前会跳过项目 Skill。真实 LLM 调用因未认证（`You are not authenticated.`）而 `BLOCKED`。此工具不同于 `grok-bot`。
- **Google Antigravity（`44.9.1`）**：`PARTIAL`——已验证被动版本探测、`.agents/plugins/dev-workflow/` 安装，以及 Antigravity Language Server `GetAllPlugins` 发现 8 个 Skill；GUI/IDE 真实调用为 `NOT_TESTED`。

完整证据矩阵位于 [docs/COMPATIBILITY.md](./docs/COMPATIBILITY.md)。跨平台 CI（[`.github/workflows/validate.yml`](./.github/workflows/validate.yml)）在 `ubuntu-latest` 和 `windows-latest` 上执行完整验证与打包测试。

## 更新、恢复与卸载

更新沿用已安装语言。要切换语言，显式传入 `--language en` 或 `--language zh-CN`。

```bash
node bin/dev-workflow.mjs update --host codex --target /path/to/your-project
```

安装中断时先预览恢复计划。

```bash
node bin/dev-workflow.mjs recover --target /path/to/your-project --dry-run
```

仅在确定要移除安装时执行。

```bash
node bin/dev-workflow.mjs uninstall --host codex --target /path/to/your-project
```

**双语安装与事务硬化保证**：
- **单目录单语言**：选定 `zh-CN` 或 `en` 后，安装器只会把对应语言映射到宿主标准的 `skills/dw-*/SKILL.md`，不会混入重复副本；`--language zh-CN` 在插件模式下同时包含 `README.zh-CN.md`。跨宿主共享目录（如 `codex` 与 `grok-build` 共用 `.agents/skills/`）禁止混用语言或就地切换（即使传入 `--upgrade-shared` 也会冲突），须先卸载已有消费者再重新安装目标语言。
- **计划-执行一致性校验（`PLAN_STALE`）**：`apply` 在 `.apply.lock` 锁内先核对主归属账本及共享目录同级账本快照，任何竞态插入或账本变化都会在写入前被拒绝，避免跳过 `--upgrade-shared` 审批或造成账本漂移。
- **Fail-closed WAL 恢复与部分卸载可见性**：恢复 WAL v2 记录事务 ID、`language`、经 `package_digest` 校验的 `source_manifest` 及每条操作前后 SHA-256。对于模糊 `pending` 操作、崩溃后用户编辑、未关联有效来源的 WAL 或账本与 WAL 语言冲突，`recover` 会保守拒绝自动覆盖并保留现场。历史账本缺少 `source_manifest` 时卸载会保留未验证文件并显式返回 `partial_uninstall`、`remaining_owned_files` 与人工清理指引。写入进程确认仍在运行时，切勿使用 `--force-unlock`。

安装到 `--scope user` 必须显式传入 `--confirm-user`。与包内容完全相同但没有归属记录的预存文件会分类为 `preexisting_identical_unowned`，卸载时保留；只有显式传入 `--adopt` 才能接管。共享目录会在卸载其中一个宿主时保留仍由其他宿主引用的文件。原生命令说明：

- Grok Build CLI：可通过 `grok plugin validate /path/to/bundle` 验证根目录（英文）或打包后的 `dist/dev-workflow-<version>-<en|zh-CN>`；在独立临时 `HOME` 下已验证 `grok inspect --json` 可发现英文和中文各 8 个 Skill。
- Pi Agent：直接在仓库根目录执行 `pi install /path/to/dev-workflow -l` 会按根 `package.json` 的 `pi.skills` 安装 `./skills`（英文版）。如需在项目启用简体中文版，请运行 `node bin/dev-workflow.mjs install --host pi --language zh-CN --target /path/to/your-project` 写入 `.pi/skills/`。

## 维护者检查与打包

测试按 `contract-static`、`installer-integration` 和 `agent-behavior-eval` 分层：

```bash
npm ci
npm run validate          # 静态契约：manifest、schema、skills、链接
npm test                  # 静态契约 + 安装器集成测试
npm run test:safety       # 安装器安全、恢复、权限与路径限制
npm run test:scenario     # SC-01..SC-12 场景契约和 fixture 冒烟测试
npm run test:eval         # Agent 行为评估（离线、确定性沙盒）
npm run pack              # 生成 en 与 zh-CN 双语发布目录和 ZIP（dist/）
npm run verify:dist       # 校验双语目录与 ZIP 条目、Skill 结构及 SHA-256 一致性
```

交互式真实 LLM 行为验证（`codex`、`pi`）可由维护者执行 `npm run eval:live`（`scripts/run-live-evals.mjs`）。打包和分发校验中的 `scanSensitiveArtifacts` 只是确定性的正则/文件大小预检查，不是具有完整语义理解的 DLP；信任模型详见 [安全与供应链](./docs/SECURITY.md)。

## 文档

- [架构](./docs/ARCHITECTURE.md)
- [兼容性概览](./docs/COMPATIBILITY.md)
- [安全与供应链](./docs/SECURITY.md)
- [来源与上游归属](./docs/PROVENANCE.md)
- [发布检查清单](./docs/release-checklist.md)
