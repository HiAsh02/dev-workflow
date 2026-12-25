# 交接快照（`<主题>`）

## 1. 元数据与授权边界

- **模式**：`full-takeover | delegated-slice | readonly-diagnosis`
- **write_authorized**：`no`（`yes | no`——不得从交接文档推断 commit、push、PR 或部署权限）
- **活跃锚点**：`<分支 / PR / 规格路径 / 在审 ID，无则填无>`
- **发送端停写声明**：`<发送端已停止编辑的文件或仓库范围>`

## 2. 已对齐定案与已排除死胡同

### 已对齐定案（无重开条件勿推翻）
- `<定案>` — **仅在以下情况重开**：`<条件>`

### 已排除死胡同（附实测证据）
- `<已尝试方案>` — **失败原因**：`<实测现象 / 证据>` → **正确方向**：`<替代方案>`

## 3. 写归属快照与避让清单

<!-- 原样粘贴以下脚本输出：node <skill-dir>/scripts/handoff-snapshot.mjs snapshot --repo <repo> [--writable <abs-file> ...] -->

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

- **只读参考文件**：`<绝对路径>`
- **严格避让清单**：严禁修改、格式化、暂存或回滚以上未声明脏文件。

## 4. 进展与唯一 `next_action`

- **已完成（附验证证据）**：`<条目与证据>`
- **当前阻塞 / 缺口**：`<无或具体缺口>`
- **唯一 `next_action`**：`<接收端第一步精确动作>`

## 5. 验证与冷启动 Prompt

- **已执行验证**：`<命令>` → 退出码 `<码>`（`<摘要>`）
- **接收端必跑检查**：`<修改后必须执行的命令>`

### 冷启动 Prompt（≤ 12 行）

```text
<简短业务主题>
1. 严格读取指定交接文件：<abs-handoff-path>（文件不存在直接报错停止，严禁回退旧文件）。
2. 首改前必须执行：node <skill-dir>/scripts/handoff-snapshot.mjs verify <abs-handoff-path>
   - INVALID（rc=2）或授权不明 → 冻结全部写入并报告。
   - 仓库漂移 → 冻结对应整仓。单文件漂移 → 仅冻结该文件。避让全部未声明脏文件。
3. 严格遵守第 2 节已对齐定案与已排除死胡同，不重复踩坑。
4. 仅当 write_authorized: yes 且本轮授权允许时执行 `next_action`。
5. 交付前跑完必跑验证命令并报告真实退出码。
```
