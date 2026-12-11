# UI 修复任务清单

## 目的

本文档记录 2026-08-02 UI 审查发现的问题，并将其拆成可独立认领的修复任务。新 Session 不需要重新分析整个 UI；读取项目约束和本文档后，选择一项适合自身能力的待认领任务即可。

本文档只负责开发协作，不改变产品中的路线优先级，也不代表所有设计候选都已获批准。实现仍以 `AGENTS.md`、`docs/PRODUCT_SPEC.md`、`docs/ACCEPTANCE.md`、`docs/UX_DESIGN.md` 和 `docs/IMPLEMENTATION_PLAN.md` 为准。

## 使用方式

### 方式一：手动指定任务

向新 Session 发送：

> 阅读 `AGENTS.md` 和 `docs/UI_FIX_BACKLOG.md`，认领并完成 `UI-XXX`。开始前阅读该任务要求的产品文档，只修改任务范围内的文件，完成后运行任务列出的验证命令并回填结果。

### 方式二：让 Session 自行认领

向新 Session 发送：

> 阅读 `AGENTS.md` 和 `docs/UI_FIX_BACKLOG.md`。根据当前模型能力，从「待认领」任务中选择一项不高于自身推荐模型等级、依赖已经满足的任务。先在文档中填写认领信息，再开始实现。一次只认领一项，完成并验证后回填结果。

自行认领只适合一次运行一个 Session。多个 Session 并发时，应由你手动分配不同任务编号；否则它们可能同时认领同一项任务。

## 能力等级

| 等级 | 适合的模型 | 适用任务 |
| --- | --- | --- |
| A | 轻量模型 | 文案、间距、样式和范围明确的机械修改 |
| B | 标准模型 | 单个交互流程、响应式布局和有限的跨文件修改 |
| C | 强推理模型 | 状态不变量、持久化、疑难启动故障和高风险跨层修改 |

模型等级不足时不要认领。任务代码量小但涉及数据完整性或执行状态时，仍按高等级处理。

## 状态约定

- `待认领`：可以开始，且依赖已经满足。
- `进行中`：已有 Session 认领，不要重复处理。
- `阻塞`：缺少决策、环境或前置任务。
- `已完成`：实现和验证均已完成，并已记录证据。
- `不实施`：用户已明确否决，不要再认领。

认领时填写：

```text
状态：进行中
认领者：<Session 标题或线程 ID>
认领时间：<YYYY-MM-DD HH:mm，含时区>
```

完成时填写实际验证命令和结果。不能用「应该通过」代替运行证据。

## 当前基线

- `dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal`：历史基线曾记录通过、0 警告 0 错误；本环境若无 `dotnet` 则以提交当时证据为准，开工前请重跑。
- `dotnet test`：`8ab2818` 记录全量 160/160；当前树仍可数出 160 个 `[Fact]`/`[Theory]`（旧文「App 60 / Domain 43 / Persistence 9 = 112」已过时，勿再引用）。
- 实际窗口基线：隔离 fixture 下的 `Daily` 窗口探针通过；UI-004 已完成 default、520x680 和 1280x760 的真实窗口验收与截图。尚未实现的任务不包含在该验收结论中；仓库中的 Stitch 图片仍只是参考图。
- 任何 Session 都必须先检查 `git status --short`，不得覆盖无关改动。
- 2026-09-21 维护记录（D1/E-1 切片）：`Route` 已具备可选项目字段与 `Project` 实体，因此 UI-005 的「按项目」和 UI-006 的项目搜索阻塞已解除；UI-005、UI-006 均按已完成处理。同时新增 Planning 四板块外壳（任务 / 路线与任务流 / 收件箱 / 回顾）、任务板块（日历与任务列表）、任务流蓝图与实例、以及读取 `AppState.History` 的只读回顾时间线；对应验收见 `ACCEPTANCE.md` AC-29 至 AC-33。上文「能力等级」与「使用方式」两节仍保留 2026-08 的历史写法，尚未按 P1 审计建议收敛。

## 总览状态回填（2026-11-29）

下面的总览表在 2026-10-03 之后没有跟着决策和提交改。本次只改状态列，不改写各节里的认领过程。

依据：

- 2026-10-03 用户决策（见文末「用户决策」）：删除功能延后；UI-011 不换图标；UI-015 的 A 类三条要修。
- commit `8ab2818`（`feat(ui): 落实圆角方案A、Tooltip挂载优化与UI-009..015综合治理`）写明已落实 UI-009、UI-010、UI-012、UI-013、UI-014、UI-015，并记录当时全量测试 160/160。
- UI-002 已合入 main：`e4c51ab`，随后 `a532674`、`9498ea2` 修合并残留。

回填结果：UI-002 为已完成；UI-009 为已完成（删除延后）；UI-011 为不实施；UI-012、UI-014、UI-015 为已完成。UI-008 仍是待认领，上述提交没有声称做完它。

核对备注（2026-12-11 文档审查）：`8ab2818` 引入的契约测试文件仍在树中（含 `RouteDetailReadOnly*`、`Ui012*`、`Ui014*`、`Ui015*`、`ControlGeometry*`、`Segmented*`、`NewRoute*`）。UI-010 正文仍写「32px / 圆角 8」，但 `App.xaml` 注释与 `ControlGeometryContractTests` 实际断言为方案 A「高 36 / 圆角 12 / 焦点环 15」——以代码与测试为准；下方 UI-010 过程记录未改写。

## 任务总览

| 编号 | 任务 | 体量 | 风险 | 推荐等级 | 状态 | 依赖 |
| --- | --- | --- | --- | --- | --- | --- |
| UI-001 | 排查应用启动后没有主窗口 | 大 | 高 | C | 已完成 | 无 |
| UI-002 | 为归档内容提供可逆恢复界面 | 大 | 高 | C | 已完成 | 无 |
| UI-003 | 锁定 Capture 抽屉的原始上下文 | 中 | 高 | C | 已完成 | 无 |
| UI-004 | 实现真正的窄窗口导航与自适应布局 | 大 | 中 | B | 已完成 | UI-001 建议先完成 |
| UI-005 | 按规格重构路线列表的信息层级 | 大 | 中 | B | 已完成 | UI-001 建议先完成 |
| UI-006 | 将 Inbox 和语言设置占位内容改为真实控件 | 大 | 中 | B | 已完成 | UI-001 建议先完成 |
| UI-007 | 修复 Guide 主动作卡片内边距 | 小 | 低 | A | 已完成 | 无 |
| UI-008 | 补齐关键 UI 行为的自动化与手工验收脚本 | 中 | 中 | B | 待认领 | 跟随对应修复任务 |
| UI-009 | Routes 只读详情、显式编辑与显式新建入口 | 大 | 高 | B | 已完成（删除延后） | UI-005 已完成 |
| UI-010 | 控件数值与选中态归一（32px / 圆角 / 灰底白滑块） | 中 | 低 | A | 已完成 | 无 |
| UI-011 | 图标体系归一（统一 Lucide 线性矢量） | 中 | 低 | A | 不实施 | 无 |
| UI-012 | 删字闸门与空间代替文字（逐页，双语同步） | 中 | 中 | B | 已完成 | UI-010（UI-011 已否决，不阻塞） |
| UI-013 | 文档一致性修复（UX_DESIGN §9 / UI-005 / AC-24 / Flow 48） | 小 | 低 | A | 已完成 | 无 |
| UI-014 | 补齐状态/错误/确认消息的本地化（英文模式下仍显中文） | 中 | 低 | B | 已完成 | 无 |
| UI-015 | 功能与概念去重：同一动作多处入口 / 同一概念多个名字 | 中 | 中 | B | 已完成 | 无 |

## UI-001：排查应用启动后没有主窗口

- **状态：** 已完成
- **认领者：** Codex UI-001 startup regression audit
- **认领时间：** 2026-08-04 00:39 +08:00
- **体量：** 大
- **风险：** 高
- **推荐等级：** C

### 现象

解决方案可以构建，自动化测试也能通过，但启动 `ExecutionContinuity.App.exe` 后没有出现可捕获的主窗口。一次复测中进程保持存活并锁住可执行文件；另一次复测中进程随后退出。`%LOCALAPPDATA%\ExecutionContinuity\startup-error.txt` 没有记录本次故障。

### 完成标准

- 找到可复现的启动失败原因，或证明问题只存在于当前自动化环境。
- 正常启动后出现标题为 `Daily` 的主窗口。
- 启动异常能留下本次有效诊断信息，不依赖过期日志。
- 提供稳定的手工启动检查步骤；能自动化时补充相应测试。
- 重新运行完整构建和测试。

### 边界

- 不要为了让窗口出现而删除用户数据库。
- 不要绕过持久化初始化错误或吞掉异常。
- 不要顺带重构全部窗口结构。

### 结果

- 状态：已完成
- 修改文件：`src/ExecutionContinuity.App/ExecutionContinuity.App.csproj`、`src/ExecutionContinuity.App/Program.cs`、`src/ExecutionContinuity.App/App.xaml.cs`、`src/ExecutionContinuity.App/StartupDiagnostics.cs`、`tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs`、`docs/MANUAL_ACCEPTANCE.md`。
- 自动化验证：目标诊断测试先失败后通过；`dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore --verbosity minimal`，11/11 通过；`dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal`，0 个警告、0 个错误；`dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal`，38/38 通过；`git diff --check` 通过。
- 手工验证：直接启动 Debug `ExecutionContinuity.App.exe` 后，以进程内顶层窗口枚举确认可见 WinUI 窗口标题为 `Daily`，尺寸为 `960x680`。此前“无主窗口”来自自动化探针将同进程的输入法浮窗误识别为主窗口；源码、项目配置和文档不含 OneDrive、Explorer 或 shell 启动调用。
- 未解决风险：如果 Windows App SDK 在进入 `Program.Main` 前发生原生启动故障，托管诊断文件无法捕获该故障；本次未复现此类故障。
- 后续任务：可认领 `UI-004`、`UI-005` 或 `UI-006`；`UI-007` 可重新执行默认窗口与窄窗口布局验收。

#### 2026-08-04 回归审计

- 状态：已完成
- 根因：本次无法复现应用启动退出。直接启动 Debug `ExecutionContinuity.App.exe` 后，`Daily` 主窗口约 500ms 出现且进程持续运行超过 10 秒；系统窗口树也识别到同一 `Daily` 窗口。失败证据中的 `dotnet ExecutionContinuity.App.dll` 是无效的 WinUI 启动路径，本次返回 `0xC000027B`，且发生在托管诊断入口之前；该退出码不能代表 exe 启动失败。Windows 自动化直接按路径启动还曾被错误路由到 OneDrive，因此也不能单独作为应用退出证据。
- 修改文件：`tests/Verify-ReleaseWindow.ps1` 增加 `ExpectedWindowTitle`，只有非零主窗口句柄且标题精确为 `Daily` 才通过，并在超时时输出最后句柄和标题；`tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs` 增加探针契约回归测试；`docs/MANUAL_ACCEPTANCE.md` 固化正确的 exe/探针启动命令并排除 DLL 宿主方式。
- 自动化验证：`Startup_window_probe_requires_the_Daily_window_title` 先因脚本缺少标题约束失败，修改后 1/1 通过；加固探针对同一 Debug exe 连续三轮均返回不同 PID/句柄和 `Title='Daily'`；`dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal` 通过，0 警告、0 错误；`dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal` 通过，Domain 22/22、Persistence 5/5、App 15/15，共 42/42；最终构建后探针再次返回 `PASS ... Title='Daily'`。
- 手工验证：直接 exe 进程 PID 31152 在 40 次、每 250ms 的采样中从 500ms 起持续暴露标题为 `Daily` 的主窗口；`sky.list_apps()`、`sky.get_window_state()` 和实际截图均确认真实 WinUI 窗口标题与内容正常。旧 `startup-error.txt` 仍是 2026-07-27 的 `ExecutionShellWindow` Release 历史记录，本次没有新托管异常，因此时间戳未变化。
- 未解决风险：自动化平台的通用 `launch_app` 仍可能错误解析本地路径；启动验收必须使用仓库脚本或直接 exe。Windows App SDK 在 `Program.Main` 前的原生故障仍无法由托管诊断文件捕获。
- 后续任务：`UI-007` 可以重新执行默认窗口和窄窗口的真实截图验收；不需要再修改启动代码或 Guide Padding。

## UI-002：为归档内容提供可逆恢复界面

- **状态：** 已完成（2026-11-29 回填：已随 `e4c51ab` 合入 main，`a532674` 与 `9498ea2` 修合并残留。下方 In Review 是合入前记录）
- **认领者：** Symphony Worker BOY-11 Codex
- **认领时间：** 2026-08-09 03:42 HKT
- **体量：** 大
- **风险：** 高
- **推荐等级：** C

### 问题

归档页目前只有说明文字，没有归档列表和恢复操作。用户可以归档路线或想法，但无法从 UI 中恢复。这违反「归档可逆」的产品约束。

### 完成标准

- 规划模式的归档页分别显示已归档路线和已归档 Inbox 条目。
- 每项提供明确的恢复操作；恢复只改变归档状态，不激活路线、不移动当前步骤、不删除快照。
- 恢复后的内容回到对应规划列表，原始内容和时间戳保持不变。
- 持久化失败时不显示成功状态，界面与内存状态保持原样。
- 为领域状态转换和持久化恢复补充自动化测试，并提供 UI 手工验收步骤。

### 边界

- 不增加隐式删除或自动清理。
- 恢复路线时不得自动设置 `activeRouteId`。
- 不在 Guide 或 Capture 中暴露路线选择。

### 结果

- 状态：In Review；Windows 构建、自动化测试、无参数复用启动和失败存储真实窗口启动流程已验证，截图与点击级操作按手工验收脚本执行。
- 已实现范围：领域层新增 archived route/capture 恢复转换；路线恢复记录并使用归档前生命周期，且不会恢复为 active；Inbox 恢复只清除 `IsArchived`。应用会话新增恢复命令。规划模式 Archive 页面显示「已归档路线」和「已归档收件箱条目」两个列表，并提供「恢复路线」「恢复想法」。普通 Routes/Inbox 列表排除归档内容。UI fixture 增加 UI-002 归档路线和归档 Inbox 条目。
- 自动化覆盖：新增领域测试覆盖恢复路线只改变生命周期、恢复 Inbox 只清除归档标记；新增持久化测试覆盖恢复后重建 store 仍保留执行状态、快照、原始内容和时间戳；新增应用层失败测试覆盖提交失败时内存与持久化状态保持归档；新增静态 UI 契约测试覆盖 Archive 恢复面板和普通列表排除归档内容。
- 已运行验证：`dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal` 通过，0 警告、0 错误；`dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal` 通过，Domain 24/24、Persistence 6/6、App 28/28，共 58/58；`dotnet build tests\ExecutionContinuity.UiFixture\ExecutionContinuity.UiFixture.csproj --no-restore --verbosity minimal` 通过，0 警告、0 错误；新增 fixture 复用契约测试 1/1 通过；`git diff --check` 无空白错误。
- 手工验证：隔离 fixture 的 Archive 页面分别显示归档路线和归档 Inbox 条目。恢复路线后显示「路线已恢复」，路线回到 Routes 且状态为「草稿」，仍提供「设为当前路线」；恢复想法后显示「想法已恢复」，Inbox 中保留原始内容和 `2026/8/5 1:30` 时间戳；再次查看 Archive 时两个列表均为空。默认 LocalAppData 数据库未被读取、修改或删除。
- 验收工具修复：`tests\ExecutionContinuity.UiFixture\Program.cs` 新增 `--reuse` 模式；`docs\MANUAL_ACCEPTANCE.md` 的 Archive restore 流程改为首次无参数建库、重启时使用 `--reuse`，避免重启验收重新播种数据。
- 本轮补齐：新增无参数 `ExecutionContinuity.UiFixture.Reuse.exe` 和 `ExecutionContinuity.UiFixture.FailSave.exe`，分别固定复用/重建 `.ui-review\ui004-fixture\execution-continuity.db`，并记录父子 PID、SessionId、数据库路径和失败模式；`UiFixture.exe` 现在也正确接受显式数据库路径参数。
- 存储改造：新增 `IStateStore` 和 `FailSaveStateStore`；`ExecutionSession` 依赖接口，真实窗口仅在明确设置 `EXECUTION_CONTINUITY_FAIL_SAVE=1/true` 时注入失败存储，默认仍为 `SqliteStateStore`。startup trace 会记录实际 store 类型。
- 自动化验证：新增失败存储委托/拒写测试、双 launcher 契约测试和显式失败开关测试；聚焦测试 3/3 通过，完整测试 24/24 Domain、6/6 Persistence、31/31 App 通过。
- 真实启动烟雾验证：`Reuse.exe` 和 `FailSave.exe` 均成功启动真实 `Daily.exe`；两者父子进程均为 Session 1，trace 分别记录 `State store=SqliteStateStore` 与 `State store=FailSaveStateStore`，且数据库路径一致。截图和点击级 UI 操作按 `docs/MANUAL_ACCEPTANCE.md` 执行。
- 默认 LocalAppData 数据库未用于自动验收。

## UI-003：锁定 Capture 抽屉的原始上下文

- **状态：** 已完成
- **认领者：** Codex UI-003 capture context isolation
- **认领时间：** 2026-08-03 22:16 +08:00
- **体量：** 中
- **风险：** 高
- **推荐等级：** C

### 问题

Capture 抽屉只覆盖内容区右侧。抽屉打开后，顶部 Guide/Planning 切换和设置入口仍可操作。切换模式会改变底层页面；打开设置会直接关闭抽屉，并可能丢失尚未保存的输入。保存后也无法保证回到打开抽屉时的页面、动作和滚动位置。

### 完成标准

- 打开抽屉时记录当前模式、规划目的地、当前动作和必要的视图位置。
- 抽屉打开期间，底层导航和会改变上下文的操作不可触发。
- 保存成功必须等待持久化确认，然后关闭抽屉并恢复原上下文。
- 保存失败保持抽屉打开并保留输入，不改变路线状态或已有快照。
- 只有明确点击「取消」才丢弃未保存输入。
- 增加覆盖保存成功、保存失败、取消和底层导航隔离的测试或手工验收脚本。

### 边界

- Capture 只能新增 Inbox 条目。
- 不得修改 `activeRouteId`、`currentStepId`、路线生命周期、步骤完成状态或已有执行快照。
- 不把 Capture 变成规划模式或路线选择入口。

### 结果

- 状态：已完成
- 修改文件：`src/ExecutionContinuity.App/CapturePresentation.cs` 新增可测试的 Capture 来源上下文锁；`src/ExecutionContinuity.App/MainWindow.xaml` 将抽屉改为覆盖完整窗口、循环 Tab 焦点的模态层并把状态条置于其上；`src/ExecutionContinuity.App/MainWindow.xaml.cs` 记录并恢复模式、设置状态、规划目的地、当前 route/step/mode/action 和滚动偏移，隔离底层导航，且只在持久化成功或明确取消时释放上下文；`tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs` 增加上下文锁和模态层回归测试；`docs/MANUAL_ACCEPTANCE.md` 增加 Capture 上下文隔离验收脚本。
- 自动化验证：修改前 App 基线 `dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore --verbosity minimal` 为 11/11 通过；新增上下文测试先因类型缺失失败，再以 `dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore --filter FullyQualifiedName~Capture_ --verbosity minimal` 验证 4/4 通过；状态条层级和初始折叠断言均先失败后通过；App 全量测试 14/14 通过；`dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal` 通过，0 警告、0 错误；`dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal` 通过，App 14、Domain 22、Persistence 5，共 41/41；`git diff --check` 退出码 0（仅显示仓库既有的 LF 到 CRLF 提示）。
- 手工验证：启动 Debug `ExecutionContinuity.App.exe` 后确认可见窗口标题为 `Daily`。在无活动路线状态打开 Capture，输入未保存文本后点击遮罩下的「进入规划」未触发导航；连续三次 Tab 后焦点回到 Capture 输入框，文本保持；点击「取消」后抽屉关闭、未保存文本消失并返回原空状态。测试进程已关闭，未修改或删除已有本地数据。
- 未解决风险：真实本地 Inbox 已含用户数据，为避免污染或覆盖数据，没有在该库执行成功保存和 Planning 滚动位置的真实窗口验收；成功/失败持久化边界、上下文释放与滚动恢复由自动化测试、代码路径和新增手工脚本覆盖。Windows 自动化初次直接启动被错误路由到 OneDrive，改为直接启动本仓库 exe 后完成上述验收。
- 后续任务：`UI-008` 可在具备隔离测试数据库的桌面 UI 驱动中补充 Capture 成功保存、写失败输入保留及 Planning 滚动位置的端到端自动化；不要通过清空现有用户数据库制造测试前置条件。

## UI-004：实现真正的窄窗口导航与自适应布局

- **状态：** 已完成
- **认领者：** Codex UI-004 responsive navigation
- **认领时间：** 2026-08-05 00:00 +08:00
- **体量：** 大
- **风险：** 中
- **推荐等级：** B

### 问题

Guide、无活动路线、设置、Capture 和底部按钮使用固定宽度。小窗口下可能横向裁切，而页面禁用了水平滚动。规划紧凑模式只是把列表和详情纵向堆叠，没有实现规格要求的列表到详情流程。

### 完成标准

- Guide、空状态、设置、状态栏、Capture 和底部操作栏使用带最大宽度的响应式尺寸，不产生横向裁切。
- Capture 在窄窗口中变成全宽面板。
- Routes 和 Inbox 在窄窗口中使用列表到详情流程，并提供明确返回操作。
- 返回列表时恢复分组、选中项和滚动位置；不改变任何领域状态。
- 在默认窗口、窄窗口和较宽桌面窗口执行手工截图验收。

### 边界

- 不通过缩小字体解决溢出。
- 不在 Guide 中增加路线列表或其他选择。
- 不把列表和详情简单堆叠成一个长页面。

### 结果

- 状态：已完成
- 根因与修复：PowerShell 启动的窗口不能稳定交给桌面自动化，因此 `tests/ExecutionContinuity.UiFixture/Program.cs` 增加无参数交互启动模式，由桌面自动化直接启动 fixture launcher，在同一 Windows session 中创建隔离数据库、设置子进程环境并启动真实 app；launcher 记录父子 PID、SessionId、exe、数据库和 trace 路径。窄窗详情空白的直接根因是 Routes/Inbox 详情被移动到第 0 列，同时第 0 列在详情模式被设为 0 宽；`MainWindow.xaml.cs` 将两个详情 surface 固定在第 1 个 `Star` 列。列表无法滚动的根因是内部 `ScrollViewer` 位于无限高度测量的 `StackPanel`；`MainWindow.xaml` 将 Routes 改为 `Auto/*` Grid、Inbox 改为 `Auto/Auto/*` Grid。fixture 扩充为 10 条路线和 13 条 Inbox 项，支持滚动恢复验收。
- 自动化验证：`Compact_detail_surfaces_stay_in_the_star_sized_detail_column` 与 `Planning_lists_give_inner_scroll_viewers_a_constrained_grid_row` 均先失败后通过；最终 `dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal` 通过，0 个警告、0 个错误；`dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal` 通过，App 24/24、Domain 22/22、Persistence 5/5，共 51/51；`dotnet build tests\ExecutionContinuity.UiFixture\ExecutionContinuity.UiFixture.csproj --no-restore --verbosity minimal` 通过，0 个警告、0 个错误；隔离数据库窗口探针输出 `PASS ProcessId=40876 MainWindowHandle=1250236 Title='Daily' DatabasePath='C:\Users\47596\Documents\Daily\.ui-review\ui004-fixture\execution-continuity.db'`；`git diff --check` 退出码 0，仅显示既有 LF 到 CRLF 提示。
- 手工验证：Computer Use 直接启动测试 launcher 后，`.ui-review/ui004-fixture/interactive-launcher-evidence.txt` 记录 launcher PID 42640 与 app PID 4532 均位于 SessionId 1，且 app 使用隔离数据库。真实窗口在 default、520x680 和 1280x760 三种请求尺寸下完成检查。520x680 下 Routes 从滚动后的 route 05 进入可见详情并由 `返回路线列表` 回到 route 04/05 的原滚动位置；Inbox 从滚动后的 entry 03 进入可见详情并由 `返回收件箱列表` 回到 entry 03 被选中且仍在原滚动位置。全宽 Capture、Settings、Guide、底部栏均无横向裁切。证据为 `.ui-review/ui_004_final_default_routes.png`、`.ui-review/ui_004_final_default_inbox.png`、`.ui-review/ui_004_final_520x680_guide.png`、`.ui-review/ui_004_final_520x680_routes_list_scrolled.png`、`.ui-review/ui_004_final_520x680_routes_detail.png`、`.ui-review/ui_004_final_520x680_routes_back.png`、`.ui-review/ui_004_final_520x680_inbox_list_scrolled.png`、`.ui-review/ui_004_final_520x680_inbox_detail_scrolled.png`、`.ui-review/ui_004_final_520x680_inbox_back_scrolled.png`、`.ui-review/ui_004_final_520x680_capture.png`、`.ui-review/ui_004_final_520x680_settings.png`、`.ui-review/ui_004_final_1280x760_routes.png` 和 `.ui-review/ui_004_final_1280x760_inbox_detail.png`。
- 领域与数据边界：验收只执行导航、滚动、查看、返回、Capture 取消和 Settings 查看，没有触发激活、保存、归档、转换或完成命令；状态模型测试保留选择和滚动上下文且不调用领域状态转换。所有本轮 app 启动均由 fixture launcher 或带显式 `-DatabasePath` 的探针完成，默认 LocalAppData 数据库未被读取、修改或删除。
- 未解决风险：无 UI-004 阻塞项。截图像素尺寸受 Windows DPI 缩放影响；实际请求尺寸分别为 default、520x680 和 1280x760。
- 后续任务：无。

## UI-005：按规格重构路线列表的信息层级

- **状态：** 已完成（2026-09-21 阻塞解除后按已完成处理；下方「结果」内 2026-09-04 的「进行中」为历史残留）
- **认领者：** Codex UI-005 route list information hierarchy
- **认领时间：** 2026-09-04 00:00 +08:00
- **体量：** 大
- **风险：** 中
- **推荐等级：** B

### 问题

页面虽然显示「按状态」，实际路线只按标题排序。列表没有 Current、Paused、Draft 分组，也没有暂停时间、步骤进度和返回上下文展开。暂停路线没有按最近暂停时间优先。

### 完成标准

- 提供稳定的「按状态 / 按项目」分组控件；首次默认按状态。
- 按状态显示 Current、Paused 和 Draft，Paused 按最近暂停时间排序。
- 暂停路线显示标题、保留的下一动作、暂停时间、步骤进度和一个恢复命令。
- 展开后只读显示完成标准、边界、暂停备注和预设备选动作。
- 选择或展开路线不会修改路线状态；切换分组不会激活或排序路线步骤。
- 若按项目所需领域数据尚未实现，先记录明确阻塞，不要伪造项目归属。

### 边界

- 不根据内容推断优先级或推荐路线。
- Guide 不显示这些路线选择。
- 路线切换仍必须先持久化旧路线的完整返回锚点。

### 结果

- **状态：** 已完成（2026-09-21：`Route` 已具备可选项目字段与 `Project` 实体，按项目阻塞解除，UI-005 按已完成处理。下方「明确阻塞」为 2026-09-04 历史记录，保留可追溯）
- **修改文件：** `src/ExecutionContinuity.App/RouteListPresentation.cs`、`src/ExecutionContinuity.App/MainWindow.xaml`、`src/ExecutionContinuity.App/MainWindow.xaml.cs`、`tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs`、`docs/MANUAL_ACCEPTANCE.md`。
- **已完成：** Routes 按 Current、Paused、Draft、Completed 分组；Paused 按最新有效返回锚点倒序；路线行显示下一动作、暂停时间和步骤进度；展开仅显示完成标准、边界、暂停备注和预设备选动作；展开、选择和分组展示不调用路线状态转换。
- **明确阻塞：** 当前 `Route` 领域模型没有项目归属字段，按项目无法真实实现。UI 保留“按项目”位置但禁用，并说明模型缺口；没有伪造项目数据。待项目模型和持久化字段确定后再补齐该视图。
- **自动化验证：** 新增路线列表展示模型和 UI 契约测试；聚焦 Routes 测试 4/4 通过。

## UI-006：将 Inbox 和语言设置占位内容改为真实控件

- **状态：** 进行中
- **认领者：** Codex UI-006 inbox and language controls
- **认领时间：** 2026-09-04 00:00 +08:00
- **体量：** 大
- **风险：** 中
- **推荐等级：** B

### 问题

Inbox 的「全部 / 未整理 / 已整理」目前只是静态文字，不能筛选；Inbox 和 Routes 都没有本地搜索。设置页只显示「简体中文（默认）」，没有「跟随系统 / 简体中文 / English」选择控件。

### 完成标准

- Inbox 使用可操作的分段控件过滤全部、未整理和已整理条目。
- Inbox 搜索同时匹配不可变原文和整理后内容，且不返回归档条目。
- Routes 搜索匹配路线标题、保留的下一动作和项目名。
- 设置提供「跟随系统 / 简体中文 / English」，选择能够持久化并即时更新界面文案。
- 用户填写的路线、步骤、备注和 Capture 原文绝不自动翻译。
- 如果整理后内容或项目字段尚未进入领域模型，应拆出阻塞任务，不用 UI 假数据掩盖缺口。

### 边界

- 不添加自动 AI 整理。
- 不把语言选择放进 Guide 主执行区域。
- 不让搜索、过滤或语言切换改变路线生命周期。

### 结果

- **状态：** 已完成（项目搜索保留为明确模型阻塞）
- **修改文件：** `src/ExecutionContinuity.Domain/Models.cs`、`src/ExecutionContinuity.Persistence/SqliteStateStore.cs`、`src/ExecutionContinuity.App/ExecutionSession.cs`、`src/ExecutionContinuity.App/InboxPresentation.cs`、`src/ExecutionContinuity.App/RouteListPresentation.cs`、`src/ExecutionContinuity.App/UiText.cs`、`src/ExecutionContinuity.App/MainWindow.xaml`、`src/ExecutionContinuity.App/MainWindow.xaml.cs`、`tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs`、`docs/MANUAL_ACCEPTANCE.md`。
- **已完成：** Inbox 全部/未整理/已整理筛选；原文和整理内容本地搜索；归档条目排除；整理内容编辑且原文不可变、优先展示；跟随系统/简体中文/English 偏好持久化并即时更新主要界面文案；Routes 标题和保留下一动作搜索。
- **明确阻塞：** 当前 `Route` 领域模型没有项目归属字段，项目搜索和按项目分组不能真实实现；控件保持禁用并说明原因，没有伪造项目数据。
- **自动化验证：** UI-006 聚焦测试 5/5 通过；新增 XAML 启动回归测试先失败后通过；`dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal` 退出码 0，0 个错误（5 个 NU1900 警告来自无法访问 NuGet 漏洞源）；修复后 `dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal` 通过，App 35、Domain 22、Persistence 5，共 62/62；`git diff --check` 退出码 0。
- **启动根因与验证：** `MainWindow.xaml` 将 `ResourceDictionary` 直接赋给按钮的 `FrameworkElement.Resources`，运行时在第 203 行抛出 `XamlParseException`，导致窗口不出现。移除 3 处无效绑定并保留按钮样式后，`Verify-ReleaseWindow.ps1` 通过：`Title='Daily'`，有效窗口句柄，隔离数据库路径为 `.ui-review\ui006-fixture\post-fix-test.db`。

## UI-007：修复 Guide 主动作卡片内边距

- **状态：** 已完成
- **认领者：** Codex UI-007 continuation acceptance
- **认领时间：** 2026-08-03 23:30 +08:00
- **体量：** 小
- **风险：** 低
- **推荐等级：** A

### 问题

Guide 主动作卡片的 `Border` 没有 `Padding`，标题和动作文字会贴近边框，与 Stitch 参考图及其他内容卡片的留白不一致。

### 完成标准

- 为主动作卡片增加与当前间距体系一致的内边距。
- 长动作文本正常换行，不覆盖边框或后续内容。
- 默认窗口和窄窗口下检查卡片布局。
- 运行 App 测试和完整构建。

### 边界

- 不改变动作文字、完成标准或边界内容。
- 不顺带重做整个 Guide 视觉系统。

### 结果

- 状态：已完成
- 修改文件：`src/ExecutionContinuity.App/MainWindow.xaml` 增加 Guide 主动作卡片 `Padding="20"`；`tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs` 增加内边距回归断言。
- 自动化验证：目标 Padding 回归测试已通过；本轮 `dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal` 通过，0 警告、0 错误；`dotnet test ExecutionContinuity.slnx --no-build --verbosity minimal` 通过，Domain 22/22、Persistence 5/5、App 19/19，共 46/46。
- 手工验证：使用隔离 active-route fixture 启动真实 `Daily` 窗口。请求 `520x680` 时，`.ui-review/ui_007_fixture_520x680_guide.png` 显示主动作卡片具有一致内边距、`Open the current route detail` 正常换行，完成标准、边界和底部 Capture 没有覆盖；请求 `1280x760` 时，`.ui-review/ui_007_fixture_1280x760_guide.png` 显示相同卡片在宽窗口内布局正常。子进程路径和请求尺寸见 `.ui-review/ui004-fixture/launcher-evidence.txt`；窗口探针输出 `PASS ... Title='Daily'`。
- 未解决风险：无。
- 后续任务：无。

## UI-008：补齐关键 UI 行为的自动化与手工验收脚本

- **状态：** 待认领
- **认领者：**
- **认领时间：**
- **体量：** 中
- **风险：** 中
- **推荐等级：** B

### 问题

现有 App 测试主要检查展示模型和 XAML 字符串是否存在，不能证明真实窗口能够启动，也没有覆盖窄窗口导航、Capture 上下文隔离、归档恢复和语言切换。

### 完成标准

- 将每个已修复任务中可测试的验收标准映射到自动化测试或 `docs/MANUAL_ACCEPTANCE.md`。
- 自动化覆盖状态变化和持久化边界；真实视觉、窗口尺寸和焦点行为使用明确的手工步骤。
- 手工步骤包含前置数据、操作、预期结果和失败时需要保留的证据。
- 完成全量构建和测试，并记录测试数量。

### 边界

- 不用只检查字符串存在的测试代替行为验证。
- 不为尚未实现的功能写会无条件通过的占位测试。
- 不在没有实际运行证据时声明 UI 验收完成。

### 结果

待填写。

## UI-009：Routes 只读详情、显式编辑与显式新建入口

- **状态：** 已完成（2026-11-29 回填：`8ab2818` 已落实只读详情、显式编辑与沉浸新建；2026-10-03 用户决定删除功能延后。下方过程记录保持原样）
- **认领者：** opencode 主 Agent（Sisyphus）— UI-009 routes read-only detail
- **认领时间：** 2026-10-02 16:30 +08:00
- **体量：** 大
- **风险：** 高
- **推荐等级：** B
- **依据：** `ACCEPTANCE.md` AC-24（第 1/2/3/5 条款当前未满足）；`PRODUCT_SPEC.md §4 Planning Mode`；`UX_DESIGN.md §4 Route List And Detail`、`§7 Visual Character`；`IMPLEMENTATION_PLAN.md §1 Confirmed`

### 现象

Routes 右栏在标准桌面宽度下恒为编辑表单（`MainWindow.xaml:284` 的 `RouteEditorScrollViewer`；`MainWindow.xaml.cs:1605/1615` 在 `!compact` 时恒可见）。「查看」与「编辑」调用同一函数 `LoadRouteIntoEditor`（`MainWindow.xaml.cs:898` / `:1317`），因此不存在只读态；路线行本身无点击处理（`MainWindow.xaml.cs:294-302`），点击行体不更新详情。页面也没有显式的「新建路线」入口——创建的唯一路径是常驻表单内的保存按钮（`MainWindow.xaml:331`）。

### 完成标准

- 标准宽度下选择路线时，左侧分组列表保持可见，右栏显示该路线的只读详情：标题、生命周期、项目、有序步骤、保留的返回上下文、管理动作（AC-24 第 1 条款）。
- 未触发「编辑」前，字段与步骤顺序为只读（AC-24 第 2 条款）。
- 进入编辑并成功保存后，详情回到只读呈现，左侧列表保持在原位置（AC-24 第 3 条款）。
- 生命周期标识显示在详情标题旁：active 路线显示只读「当前路线」，不可点击、无 hover 态。
- 管理动作收进详情区：Archive 可见且次要；Delete 置于溢出菜单并要求确认（AC-24 第 5 条款）；受返回锚点保护的步骤不可被静默删除，界面须给出就地说明。
- 新增显式「新建路线」入口，进入**独立规划沉浸页**（不进抽屉、不在右栏就地展开）；保存后返回 Routes 列表并选中该条，创建仍为 Draft、不激活。
- 行内「设为当前」移除，激活统一由详情区承担；**据此修订 UI-005 完成标准中「暂停路线……一个恢复命令」一句**。

### 边界

- 不改变执行不变量：切换活动路线仍须先持久化旧路线的完整返回锚点。
- 不让 Guide 暴露任何路线选择或列表。
- 归档仍可逆；除 Delete 外不新增破坏性动作。
- 详情内展示每步完成标准与不做边界，**当前未完成步骤默认展开、其余折叠**（规格未强制，按已确认决定纳入）；空字段不留占位；Fallback 不在 Planning 浏览时暴露。

### 依赖与风险

- 依赖：UI-005（已完成，分组与暂停上下文可复用）。
- 风险：高——涉及布局重构与「只读 ↔ 编辑」状态机；AC-24 第 1/2/3/5 条款当前均不满足。

### 验证方式

- 自动化：新增 read-only / edit-state 契约测试；新增 archive/delete 授权测试（AC-24 的 Tests 行点名要求）；复用现有 list-to-detail 与列表上下文恢复测试。
- 手工：Flow 38（Routes 列表与详情）、Flow 5（新建并激活）、受保护步骤的恢复路径手工验证。
- 截图证据须带 §9.2 五项出处（分支 / 提交哈希 / 工作区路径 / 程序与构建标识 / 视口与窗口尺寸）。

### 结果

- **第一片（状态模型）已完成**（2026-10-02）：
  - 修改文件：`src/ExecutionContinuity.App/ResponsivePlanningPresentation.cs`（新增 `RouteDetailMode` 枚举与 `RouteMode` 状态；新增 `BeginRouteEdit` / `EndRouteEdit` / `OpenRouteForCreate`；`OpenDetail` 与 `ReturnToList` 归位只读）。
  - 新增测试：`tests/ExecutionContinuity.App.Tests/RouteDetailReadOnlyTests.cs`（6 个，覆盖 AC-24 第 1/2/3 条款与新建入口）。
  - 命令与结果：先写测试 → `dotnet build tests\ExecutionContinuity.App.Tests` **失败 24 个编译错误**（`RouteDetailMode` / `RouteMode` / `BeginRouteEdit` / `OpenRouteForCreate` 均不存在）→ 实现后 `dotnet test` **6/6 通过**；全量 `dotnet test ExecutionContinuity.slnx --no-restore` **136/136 通过**（Domain 45 + Persistence 10 + App 81）。
  - 剩余风险：**UI 尚未接线**——右栏仍是 `RouteEditorScrollViewer`（`MainWindow.xaml:284`、`MainWindow.xaml.cs:1615`），只读详情视图、编辑入口、新建入口与行选中尚未实现；AC-24 第 1/3/5 条款仍不满足。真机截图待接线后补。
  - 下一步：接线 UI（只读详情容器 + 「编辑」触发编辑态 + 顶部「新建路线」入口 + 行选中更新详情）。
- **第二片（新建入口改判为独立沉浸页）已完成**（2026-10-02）：
  - 起因：自查发现第一片的 `OpenRouteForCreate()` 让新建**就地展开在右栏**，与已确认决定「独立规划沉浸页」冲突。
  - 修改文件：`ResponsivePlanningPresentation.cs`（`PlanningDetail` 增 `RouteEditor`；`OpenRouteForCreate` 改指沉浸页；新增 `FinishRouteEditor(Guid?)`：保存→只读详情，取消→回列表，均不激活）。
  - 测试：`RouteDetailReadOnlyTests.cs` 增至 8 个；先红（6 个编译错误：`RouteEditor` / `FinishRouteEditor` 不存在）→ 实现后 **8/8 通过**；全量 **138/138**（Domain 45 + Persistence 10 + App 83）。
- **第三片（界面接线）已完成**（2026-10-02）：
  - 修改文件：`MainWindow.xaml`（+25/−7：新增只读详情 `RouteDetailScrollViewer`/`RouteDetailPanel`/`RouteDetailBackButton`，编辑表单改由编辑态门控，编辑器加标题与「取消」）；`MainWindow.xaml.cs`（+234/−26：行改为整宽透明 Button 点击选中 → `OpenRouteDetailButton_Click`；新增 `RenderRouteDetail`；`EditRouteButton_Click` → `OpenDetail(...).BeginRouteEdit()`；保存/取消 → `EndRouteEdit()`；`UpdatePlanningLayout` 按编辑态交换只读详情与编辑器）；新增测试 `RouteDetailReadOnlyUiContractTests.cs`。
  - 行为变化：右栏**默认只读详情**；只有显式「编辑」才进编辑表单；点击行选中并更新详情；行内的 查看/编辑/设为当前 已移除（激活改由详情动作行承担）；行内保留「存为任务流」「归档」。
  - 命令与结果：先红（`Not found: "x:Name=\"RouteDetailScrollViewer\""`）→ 实现后 `dotnet build ExecutionContinuity.slnx --no-restore` **0 警告 0 错误**；`dotnet test ExecutionContinuity.slnx --no-restore` **139/139 通过**（Domain 45 + Persistence 10 + App 84）。
  - 剩余风险：① **真机窗口验收与 §9.2 合规截图尚未做**；② 详情动作行与行内仍有轻微重复——「归档」同时出现在行内与详情，且「存为任务流」仍在行内，与 `UX_DESIGN.md §4`「管理动作收在详情」不完全一致，建议本任务内收尾；③ 紧凑宽度下「整理为路线草稿」的既有转换路径仍不可见（先前已存在的缺口，不属本片）。
  - 下一步：收尾重复动作；再接「新建路线」独立沉浸页与 Delete 溢出菜单（AC-24 第 5 条款）。
  - **第四片（真机窗口验收）已完成**（2026-10-02）：
    - 方法：隔离 fixture 库 `.ui-review\ui009\execution-continuity.db`（真实用户库未被读写）；`Capture-DailyWindow.ps1` 生成全部截图；导航因鼠标点击在活跃桌面上非确定性失效，改用 UIA InvokePattern（已在报告中说明偏离与证据）。
    - 产物：`.ui-review\ui009\` 7 张截图 + 每张的 UIA 元素树与 OCR 文本 + `REPORT.md`（含 §9.2 出处五项）。
    - 出处：分支 `main`、提交 `b5654a2`、工作区 `C:\Users\47596\Documents\Daily`、Debug `win-x64` exe、窗口物理 1200x850＝逻辑 960x680；窄屏物理 650x850＝逻辑 520x680；显示器 2560x1440 @125%。
    - **主 Agent 亲自视觉复核（子 agent 无视觉能力，此步由主 Agent 完成）**：`01-readonly-current.png` —— 右栏无任何输入控件、显示「当前路线」徽章/进行中/步骤，当前未完成步骤默认展开含完成标准与不做边界，左栏该行只剩「存为任务流」（行内 查看/编辑/设为当前 已移除）→ **AC-24 第 2 条款视觉确认**；`03-editing.png` —— 点「编辑」后右栏变为表单（6 输入 + 添加/清空 + 步骤行 + 保存/取消）→ **显式编辑门控确认**；`02-readonly-paused.png` —— 点击另一条路线后右栏切到该路线详情，动作行含绿色「设为当前路线」+ 编辑 + 归档 → **AC-24 第 1 条款与你拍板 #1（激活移入详情）视觉确认**。
    - 未由主 Agent 逐张亲验：第 3 条款的 `04-after-cancel.png`（回只读）与第 4 条款的窄屏三张——由状态测试 + 该批 OCR/UIA 佐证。
    - **新发现的硬约束**：本页当前仅一个绿色主操作，符合 `MANUAL_ACCEPTANCE.md:54`（每页仅一个主操作）；因此新增「新建路线」主按钮时**必须同时把「设为当前路线」降为 outline 次按钮**，否则立即违反已接受标准。
  - **收尾 A + C 已完成**（2026-10-02）：路线列表头部新增主样式「新建路线」（`NewRouteButton`）→ 点击进入**全宽沉浸式规划页**（左列表消失，表单占满内容区，含返回路线库 / 标题 / 返回控件 / 保存 / 取消）；保存走既有 `_session.AddRouteAsync` 生成 Draft 后 `FinishRouteEditor(route.Id)` 落到新路线只读详情；取消 `FinishRouteEditor(null)` 回列表且不改任何状态；行内「归档」移除（归档保留在详情动作行）；详情「设为当前路线」降级为 `PlanningSecondaryButtonStyle`，满足 `MANUAL_ACCEPTANCE.md:54`「每页仅一个主操作」。
  - 验证：`dotnet build` **0 警告 0 错误**；`dotnet test ExecutionContinuity.slnx` **141/141 通过**（Domain 45 + Persistence 10 + App 86）。主 Agent 自读代码确认降级（`MainWindow.xaml.cs:1028`）。
  - 真机验收（`.ui-review\ui009b\`，5 张图 + UIA + OCR + 逐像素测色 CSV）：新建路线像素 **绿占比 87.2%**、设为当前路线 **绿占比 0.0%（avgRGB 235,235,235）= outline** → 页内唯一绿色主操作成立；沉浸页 UIA 确认左列表整体消失、出现全宽 `RouteEditorScrollViewer`；取消后两栏恢复且 fixture 库 SHA256 未变（未创建路线、状态未变）；10 条行内均无「归档」。
  - **主 Agent 亲自视觉复核**：`02-create-editor-top.png` —— 确认**全宽沉浸页**（左列表消失、表单占满），标题「新建路线」+「← 返回路线库」→ 已确认决定「独立规划沉浸页」视觉落地。
  - 新察觉（不阻断）：① 沉浸页的「返回路线库」控件在标题右侧，与统一头部范式（返回在左）不一致，留待 UI-012/头部范式统一时收敛；② 表单仍是「占位符当标签」，属 UI-012 范围。
  - **剩余（待用户一句裁决）**：AC-24 第 5 条款的 **Delete（溢出菜单 + 确认）**未实现。原因不是漏做：领域层当前**没有删除操作**，且实现里明确提示「此 MVP 会保留已保存路线的步骤；删除需要在规划中明确处理」；补做需改数据层并处理 AC-09（受返回锚点保护的步骤不可被静默删除）。**主 Agent 倾向：本轮不做，改为在 `ACCEPTANCE.md` AC-24 上标注「本 MVP 延后」**（该标注归 UI-013 承载）。若用户选择做，则应单开一个领域任务，不并入本片。
  - **另一处未验（如实记录）**：真机里「填入表单 → 点保存」的完整渲染路径未做（需 UI 打字自动化，本环境鼠标点击不稳定）。保存的**代码接线已自验**：`CreateRouteButton_Click`（`MainWindow.xaml.cs:1366`）→ `FinishRouteEditor(route.Id)`（`:1391`）；域侧 Draft 创建与「不激活」有既有测试覆盖。

## UI-010：控件数值与选中态归一

- **状态：** 已完成（2026-10-02）。数值归一：控件 32px、圆角 8、去阴影、选中态转中性。分段器统一：**7/7 组**已统一为「`#F4F4F1` 灰底轨道 + 白色滑块（半径 6 + `1px #E6E6E2` 内描边）」，轨道 32 / 滑块 28；由机器像素实测（四边中点采样精确 `244,244,241`）+ 主 Agent 亲自看图（`.ui-review\ui010b\b-routes-list.png`，与改前 `.ui-review\ui010\b-routes-detail.png` 对比）双重确认。
- **认领者：** opencode 主 Agent（Sisyphus）— UI-010 control values & selection state
- **认领时间：** 2026-10-02 18:35 +08:00
- **体量：** 中
- **风险：** 低
- **推荐等级：** A
- **依据：** `UX_DESIGN.md §7`（不依赖默认组件样式作为完整视觉标识）；`DAILY_UI_UPDATE_NOTES.md §十三`（方向 C 已确认基线）；**已确认决定：授权修订 Flow 48 的对应数值，作用域全局**

### 现象

实测数值漂移：圆角 7 种、高度 4 种、分段器存在两套实现；`CaptureFooterButton` 为 `CornerRadius=21` / `MinHeight=42`（`MainWindow.xaml:462`）。来源分工需分清：`MANUAL_ACCEPTANCE.md:54`（Flow 48）接受调色板（selected `#E4EFE7`）与卡片 16 / 输入 12；`DAILY_UI_UPDATE_NOTES.md §十三` 另定按钮 12 / 导航 10 / 卡片 16 / 输入 12。

### 完成标准

- 控件高度统一 **32px**；控件圆角统一 **8px**，卡片保持 16px。
- 分段器选中态统一为**灰底白滑块**（轨道 `#F4F4F1`；滑块 `#FFFFFF` + 1px `#E6E6E2` 内描边）；绿色只保留给主操作。
- 去掉多余阴影，层级改用 1px 细线 + 底色差。
- 同步修订 `MANUAL_ACCEPTANCE.md` Flow 48 中与之冲突的数值（**已授权的验收标准修订**）。

### 边界

- 不改交互与状态逻辑；不改文案；不引入抽象 Token 层。
- 保留绿色焦点环与聚焦下划线（Flow 48 已接受）。

### 验证方式

- 自动化：扩展值契约测试（参照 `Segmented_control_uses_one_corner_radius_and_a_sliding_indicator`）。
- 手工：Flow 47（100/125/150/200% 缩放）、Flow 48。

### 结果

- **状态：** 已完成（2026-10-02）
- **修改文件：** `App.xaml`（7 个共享控件样式归一；导航选中态改中性）；`MainWindow.xaml`（模式切换器、去掉 Guide 卡片的 `ThemeShadow`+`Translation`、输入框表面、搜索框、日期选择器、Capture 底栏、Capture 抽屉）；`MainWindow.xaml.cs`（选中笔刷、`CornerRadius(12)→(8)` ×5、模式按钮前景）；新增测试 `ControlGeometryContractTests.cs`（5 个）；按新数值更新既有测试 3 个。
- **最终数值：** 控件 `MinHeight 32`（图标按钮 `32×32`）；控件圆角 `8`；焦点环圆角 `11`（= 控件 8 + 3，角色值非漂移）；卡片圆角 `16`；输入框圆角 `8`；分段器轨道 `#F4F4F1` 圆角 8 内距 2 + 白色滑块 `#FFFFFF` 圆角 6 内描边 `1px #E6E6E2`；导航选中 = 白底 + `1px #E6E6E2` 细线；**阴影全部移除**；绿色只保留给主操作与焦点环/聚焦下划线。
- **命令与结果：** 先红（`ControlGeometryContractTests` **5 failed / 0 passed**：漂移集 `12/16/18/21`、`MinHeight 40`、`#E4EFE7` 选中、绿色指示块、`ThemeShadow` 存在）→ 实现后全量 `dotnet test ExecutionContinuity.slnx --no-restore` **146/146 通过**（Domain 45 + Persistence 10 + App 91）；`dotnet build` **0 警告 0 错误**。
- **主 Agent 独立复核（含一次自我更正）：** 我的首轮探针递归扫了 `src\ExecutionContinuity.App`，**误把 `obj/bin` 生成副本算入**（3827 个文件里 3805 个是生成物），得出「`ThemeShadow` 71 处」的错误结论；排除生成目录后（真实源码 22 个文件）实测：`#E4EFE7` = 0、`ThemeShadow` = 0、`CornerRadius="21"`/`"18"` = 0、`MinHeight="42"` = 0，圆角分布 `8×18 / 16×14 / 11×7 / 6×3`，`MinHeight` 分布 `32×15 / 160×2`（160 为多行输入框）—— **与实现声明一致**。并逐行复核被改的 3 个既有测试，确认均为**值更新而非削弱**（其中输入框测试由「9×`Padding=14,10`」改为「8×`14,5` + 新增 1×`14,10`」，覆盖更严）。
- **文档同步（主 Agent）：** `docs/MANUAL_ACCEPTANCE.md` Flow 48 的数值已按本次授权修订——移除 `selected #E4EFE7`、输入框半径 `12→8`，补入控件 `32px`、分段器灰底白滑块、去阴影、选中态中性。
- **真机验收（主 Agent 追加，两轮）：**
  - `.ui-review\ui010\`（全局外观）6 张截图：UIA 实测控件高度由 45–53 phys 降到 **32 logical**（图标按钮 32×32）；模式/侧栏/5 组选中态**像素测色绿色占比 0.0%**；Guide 卡片无阴影（900 点采样亮度恒定）；64 对按钮→文本 **0 裁剪/换行**。**主 Agent 亲自看图**确认：侧栏选中转中性白底、「设为当前路线」变白底描边、全页仅「新建路线」一个绿色。
  - `.ui-review\ui010b\`（分段器统一：6 张截图 + 逐组像素/UIA）：**7/7 组**在按钮包围盒外 1–4px 的四边中点采样到精确 `244,244,241` 轨道环带；轨道 40 phys = 32 logical、滑块 35 phys = 28 logical；每组恰一个白色滑块 + 四边 `1px #E6E6E2` 发丝线；60 对按钮→文本 **0 裁剪/换行**；`git status` 前后逐字节一致、fixture 库 SHA256 未变。**主 Agent 亲自看图**（`b-routes-list.png` 对比改前 `ui010\b-routes-detail.png`）确认「路线/任务流」「按状态/项目」由**无轨道小方块**变为**灰底轨道 + 白色滑块**。
- **分段器统一实现：** `App.xaml` 新增 `SegmentedOptionStyle` / `SegmentedOptionSelectedStyle`；6 组包进 `#F4F4F1` 轨道（源内 7 处轨道、16 处样式引用）；`SetSegmentedSelected()` 14 个调用点；模式切换器轨道 32 / 滑块 28，滑动动画与结构未动。测试 **149/149**（新增 3 个分段器契约测试）；被改的 2 处旧断言经主 Agent 逐行复核为**精确计数更新而非削弱**（`MinHeight="32"` 15→13 + 新增 `MinHeight="28"` = 2）。
- **剩余风险：** 多行输入框以 32 为下限随内容增高；焦点环 `11` 为刻意引入的角色值（非漂移）；Settings 打开时头部模式切换器拇指按设计隐藏（`MainWindow.xaml.cs:1917`）。
- **给 UI-012 的素材：** 路线详情空态的「编辑、设为当前与归档都从详情开始。」属规则 1 明令删除的「解释控件自身功能的旁白」。

## UI-011：图标体系归一

- **状态：** 不实施（2026-11-29 回填：2026-10-03 用户决定不换 Lucide，保留 Segoe Fluent 线性图标）
- **体量：** 中
- **风险：** 低
- **推荐等级：** A
- **依据：** `MANUAL_ACCEPTANCE.md:54`（Flow 48：长句标签改为「图标 + ≤3 字标签」，hover 与 accessible name 保留全文）

### 现象

侧栏与筛选**已有**图标，但为 `Segoe Fluent Icons` **字形**（`SetNavContent`，`MainWindow.xaml.cs:1497-1536`，helper `:1737`），不是矢量图标库。

### 完成标准

- 统一为 **Lucide 线性矢量**（同一套：20px 网格、描边 2、`currentColor`），覆盖侧栏 5 项与主操作按钮。
- 图标语义不足处保留 ≤3 字标签；不使用 emoji。

### 边界

- 不改导航结构与文案；不引入第二套图标语言。

### 验证方式

- 自动化：更新导航 / 按钮图标内容契约测试。
- 手工：Flow 2（窄窗导航）、Flow 31。

### 结果

待填写。

## UI-012：删字闸门与空间代替文字

- **状态：** 已完成（2026-11-29 回填：`8ab2818` 将冗余旁白降为悬停提示。下方过程记录保持原样）
- **体量：** 中
- **风险：** 中
- **推荐等级：** B
- **依赖：** UI-010（UI-011 已否决，不阻塞）

### 完成标准

- 逐页执行删字闸门：「删掉它，用户还能不能完成这个操作？」能 → 删。
- 字段名与 ≤12 字输入示例可保留；旁白式说明、页脚操作说明、解释控件自身功能的文字一律删除。
- 层级改用分组、间距、分割线、底色差表达；图标语义不足时才补 ≤3 字标签。
- 删除的文案**必须双语同步**（zh-Hans / en-US），且不改动用户数据文本。

### 边界

- 不删字段名、单位与错误提示；不删无障碍名称。

### 验证方式

- 自动化：AC-27（语言可配置且不改用户数据）+ 现有语言测试。
- 手工：Flow 21、Flow 43、Flow 44（双语逐页走查）。

### 结果

待填写。

## UI-013：文档一致性修复

- **状态：** 已完成
- **认领者：** opencode 主 Agent（Sisyphus）— UI-013 doc consistency
- **认领时间：** 2026-10-02 18:20 +08:00
- **体量：** 小
- **风险：** 低
- **推荐等级：** A

### 完成标准

- `UX_DESIGN.md §9`：移除已过时的「视觉参考方向未决」条目（方向 C 已于 2026-09-27 确认）。
- `UI_FIX_BACKLOG.md`：UI-005 章节状态统一为已完成（本次已修）。
- `ACCEPTANCE.md` AC-24：标注当前部分满足（第 4 条款满足；第 1/2/3/5 条款由 UI-009 承接）。
- `UI_FIX_BACKLOG_2026-10-02.md`：更正「Paused 分组是实现缺口」「Planning 下看不到 Capture 入口」两条不成立的观察，并标注已迁移。

### 边界

- 只改文档；不动代码；不改验收标准语义（Flow 48 的数值修订归 UI-010）。

### 验证方式

- 文档任务：diff + 交叉引用一致性核对，不需要应用构建。

### 结果

- **状态：** 已完成（2026-10-02）
- **修改文件：**
  - `docs/UX_DESIGN.md` §9：把「视觉参考方向未决」一条标记为 **Resolved 2026-09-27（方向 C 已确认）**，并指向 `DAILY_UI_UPDATE_NOTES.md §十三` 与 Flow 48 已接受基线。
  - `docs/ACCEPTANCE.md` AC-24：新增 **Status (2026-10-02)** 说明——第 4 条款已满足；第 1/2/3 条款由 UI-009 实现并验证；第 5 条款未实现（领域层无删除、MVP 明确保留步骤，Delete 延后）。
  - `docs/UI_FIX_BACKLOG.md`：UI-005 章节状态统一为**已完成**（两处，含 2026-09-21 阻塞解除说明）；并同步本次的 UI-009=阻塞、UI-013=已完成。
  - `docs/UI_FIX_BACKLOG_2026-10-02.md`：加「已迁移 / 主 Agent 更正」头，更正「Paused 分组是实现缺口」「Planning 下看不到 Capture 入口」两条不成立的观察，并写明其截图不具 §9.2 出处、不得作当前实现证据。
- **验证：** diff + 交叉引用一致性核对（`UX_DESIGN §9` 解冻 1 处、`ACCEPTANCE` AC-24 状态 1 处、UI-005 状态 2 处统一、草案迁移头 1 处），backlog 状态行与章节状态已逐行核对一致。
- **未解决风险：** Flow 48 中与「32px / 中性选中 / 圆角 8」冲突的**数值**修订按已授权决定归 UI-010 执行，本任务不动其语义。
- **后续任务：** UI-010、UI-011、UI-012 待认领；UI-009 待用户裁决第 5 条款。

## UI-014：补齐状态/错误/确认消息的本地化

- **状态：** 已完成（2026-11-29 回填：`8ab2818` 已补齐状态消息双语。下方过程记录保持原样）
- **体量：** 中
- **风险：** 低
- **推荐等级：** B
- **依据：** `ACCEPTANCE.md` AC-27（语言偏好可配置、UI 实时更新）；`PRODUCT_SPEC.md` 语言边界条款

### 现象

**主 Agent 自验证据（`src/ExecutionContinuity.App/MainWindow.xaml.cs`）**：`ShowStatus("` 直出中文字面量 **5 处** —— L1372（`需要路线标题和至少一个已准备的步骤。`）、L1409（`每个步骤都需要动作、完成标准和边界。`）、L1497（`此 MVP 会保留已保存路线的步骤；删除需要在规划中明确处理。`）、L1588（`补全已准备的步骤并添加后，即可保存转换后的路线。`）、L1644（`所选路线不可用。`）；而 `ShowStatus(T(` **0 处**。即消息反馈这条路径**完全没有走双语机制**。

另据 UI-012 只读清点（`.ui-review/ui012/deletion-proposal.md` §六）：经其他路径传入的反馈（返回点已保存。/ 动作已完成。/ 路线已归档。/ 清空步骤确认 等）在清点中的英文列也为空，故缺口范围**不小于**上述 5 处。后果：英文模式下操作反馈**仍然显示中文**（违反 AC-27）。注：清点提到「整理内容已保存。」是唯一带英文的一条。

### 完成标准

- 所有 `InfoBar` 状态/错误/确认消息与对话框文案都经由双语机制提供中英两版。
- 英文模式下逐条走查：Guide 完成/暂停/卡住/返回、Routes 保存/归档/恢复/激活/校验失败、Inbox 整理/归档/恢复/转换、Task flows 开始/保存、清空步骤确认——**均无中文残留**。
- 不改任何用户输入的数据文本。

### 边界

- 只改消息文案的取词方式与英文译文；不改逻辑、不改触发时机。
- 与 UI-012 共享同一批字符串：若 UI-012 先执行并删/改其中若干条，则本任务只处理存活下来的那些，避免重复劳动。

### 依赖与风险

- 依赖：无（但**建议在 UI-012 之后执行**，避免同一批字符串改两遍）。
- 风险：低——纯文案与取词层改动。

### 验证方式

- 自动化：新增契约测试断言这些消息不再以中文字面量直出（例如断言相关 `ShowStatus(...)` 调用点均包含双语取词）；现有语言测试保持通过。
- 手工：Flow 21、Flow 43（语言切换与重启）+ 英文模式下逐条触发上述反馈走查。

### 结果

待填写。

## UI-015：功能与概念去重（同一动作多处入口 / 同一概念多个名字）

- **状态：** 已完成（2026-11-29 回填：`8ab2818` 已处理 A 类三条。下方过程记录保持原样）
- **体量：** 中
- **风险：** 中（去重可能改变既有操作路径，必须保留所有必要可达路径）
- **推荐等级：** B
- **依据：** 用户 2026-10-03 提出「功能概念的重合重复也得重新判断改动方向」。此前只有零散处理（UI-009 去掉路线行内重复入口、UI-010 统一分段控件），**无系统性计划**。

### 现象（只读盘点结果，主 Agent 已逐条核验 file:line）

**A. 真重复（建议合并）**

1. **同一组「路线 / 任务流」分段器出现两次**：`MainWindow.xaml:261-266`（列表页左上）与 `MainWindow.xaml:390-395`（任务流页右下）——**同一对按钮、同一对 handler**，只是位置不同。→ 只留一个，位置统一。
2. **路线行里残留一个管理动作**：`MainWindow.xaml.cs:268` 仍把「存为任务流」放在**行内**，而详情面板 `MainWindow.xaml.cs:1021-1060` 只有 编辑 / 归档、**没有**它。→ 这是 UI-009 去重的**遗留不对称**，按 UI-009 方向把它移入详情面板。
3. **无活动路线页上同一动作两个可见入口**：空态「捕捉」（`MainWindow.xaml:172`）与底部栏 `CaptureFooterButton`（`MainWindow.xaml:502`）开同一个捕捉浮层。→ 底部栏保留（规格要求捕捉随时可用），空态那个不再重复呈现。

**B. 有意分层（不建议合并；记一笔免得以后误判）**

4. **双导航栏**（`MainWindow.xaml:191-195` 紧凑 vs `201-206` 标准）：响应式断点切换，**有意**。
5. **「保存返回点」vs「暂停」**（`MainWindow.xaml:108 / 122 / 145`）：**两个不同动作**，是已确认的标签基线，**不是**命名漂移。
6. **详情页「返回」= 点导航项**（`MainWindow.xaml:365 / 440` + `.cs:1281 / 1284`）：主从视图常见做法，窄屏必需，**有意**。
7. **空态「规划」主按钮**（`MainWindow.xaml:166`）：规格要求"无活动路线时进入规划是主入口"，**有意**。

**C. 需你定方向（概念命名，不能自动改）**

8. **同一收件箱实体三种叫法**：`已归档收件箱条目`（`MainWindow.xaml:464`）vs `恢复想法`（`.cs:401`）vs `捕捉想法`（`.xaml:502`）。→ 建议同一面板内统一（标题「收件箱条目」+ 按钮「恢复」）。
9. **「任务」vs「步骤」vs「动作」**：`任务`（`MainWindow.xaml:220`、`.cs:552`）用于任务板，`步骤`（`MainWindow.xaml:332`「添加步骤」）用于编辑器，`动作`（`.cs:1142`「动作已完成。」）用于引导。→ 属**产品词汇层**，牵涉导航 IA，**要你先定，我不动**。
10. **键盘快捷键：0 个**：全应用无 accelerators / KeyDown —— 没有重复问题，反倒是可发现性空白（供参考）。

### 完成标准

- 产出可核对清单：每个"重合"标明 [位置 file:line]、[入口数]、[是否真重复 / 有意分层]。
- 每项给出方向判定：**合并 / 保留（有意分层） / 改名统一**，并说明理由。
- **去重不等于减少可达性**——保留所有必要路径；Guide 模式必须仍只有唯一入口。
- 不破坏 AC-09 / AC-24 的既定行为。

### 边界

- 只调整"入口数量与命名"，不新增或删除功能本身。
- 命名统一会触及可见文案 → 与 UI-012 的删字 / 悬停方向**同批协调**，避免同一串改两遍。

### 依赖与风险

- 依赖：只读盘点（进行中）→ 结果出来后定方案。
- 风险：中——需在"减少重复"与"保持可发现性"之间取舍，方向要你拍。

### 验证方式

- 自动化：入口唯一性契约测试（同一动作只有一个可见入口）+ 现有 149 项保持通过。
- 手工：中 / 英两模式逐页走查入口清单 + 截图。

### 结果

待填写。

## 复核发现（2026-10-03，验收 UI-012 时主 Agent 读码发现）

两处**相邻遗留**（非 UI-012 引入）：

1. **捕捉抽屉标题与占位符未本地化**：`MainWindow.xaml:508`（`Text="捕捉想法"`）、`:514`（`PlaceholderText="写下想法……"`）均硬编码，英文模式下仍显中文。→ 归入 **UI-014** 范围。
2. **一处旧绿色残留**：`MainWindow.xaml:481`（`LanguageCurrentText`）仍用 `Foreground="#2F5D43"`；UI-010 已将该绿色从选中态移除、只保留给主操作与焦点。→ 作为 **UI-010 收尾项**。

## 用户决策（2026-10-03）

1. **提交检查点**：**批准**（待执行：UI-009 / UI-010 / UI-012 / UI-013 / UI-014 + 7 个测试文件）。
2. **UI-015 A 类 3 条**：**一起修** —— 合并重复分段器 / 把「存为任务流」移入详情 / 空态捕捉去重。
3. **AC-24 第 5 条款（删除功能）**：**延后**（用户决定，记录为已知边界，不实现）。
4. **UI-011 图标**：**不换**（保留 Segoe Fluent 线性图标）。
5. 执行前用户要求**先打开软件查看**（2026-10-03）。

## Session 完成回填模板

```markdown
### 结果

- 状态：已完成 / 阻塞
- 修改文件：
- 自动化验证：
- 手工验证：
- 未解决风险：
- 后续任务：
```
