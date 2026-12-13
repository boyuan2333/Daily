# Daily 统一推进路线图 —— AI 优先（2026-11-29）

> **状态（2026-12-12）：本文件不再是当前队列权威（superseded）。**  
> 用户已决定界面壳换到 Electron。执行顺序以 [`2026-12-12-electron-shell-migration-roadmap.md`](2026-12-12-electron-shell-migration-roadmap.md) 为准。本文保留，不删除。  
> 已完成的 AI 地基步骤 1–5 仍然有效；原步骤 6（WinUI 鬼影 / PR #5）不再作为待合并工作；原步骤 7–15 的 Fluent/WinUI 重构不再按原样执行，仍成立的产品与视觉意图已收进新八步。  
> 设计依据仍是 [`2026-11-29-ai-intervention-direction.md`](2026-11-29-ai-intervention-direction.md)。  
> 产品行为的权威仍是 `docs/PRODUCT_SPEC.md`、`docs/ACCEPTANCE.md`、`docs/IMPLEMENTATION_PLAN.md`。介入方向的场务姿势与 §11 工程约定已获用户批准（2026-12-11）；规范正文已套用可选场务层表述。

> ~~本文件是执行队列的方向权威，取代 [`2026-11-23-fluent-redesign-roadmap.md`](2026-11-23-fluent-redesign-roadmap.md) 的队列顺序。~~（历史说明，已被 2026-12-12 Electron 路线图取代。）

## 1. 使命

Windows 本地的执行连续性守门员：清醒时写好路线；失焦时引导模式只给一个可执行动作；捕获不打断执行。

当前队列：先落地与 UI 无关、任何操作系统上都能测的 AI 场务地基，再做一个最小的待采纳表面，然后继续 11-23 已锁定的 Fluent 重构。Fluent 的四项视觉决定不变：Fluent 取代 Direction C、Mica / Acrylic 的使用范围、`MainWindow` 增量拆分、720 / 390 / 320 有效宽度。

## 2. 顺序以及壳拆分为什么不提前

| 顺序 | 步骤 | 能在无窗口环境验收的部分 |
| --- | --- | --- |
| 1 | 行为遥测与存储 | Domain + Persistence |
| 2 | 沉默优先的介入状态机 | Domain |
| 3 | 四种动作枚举 | Domain |
| 4 | 不能改写执行状态的待采纳建议 | Domain + Persistence |
| 5 | 提供者接口与空实现 | Domain + Persistence |
| 6 | 最小鬼影 / 待采纳表面 | App 契约测试 |
| 7–15 | 原 Fluent 第 1–9 步 | 与 11-23 相同 |

步骤 6 放在 Fluent 之前。原 Fluent 第 3 步（拆壳）**不是**步骤 6 的硬前置：今天的 `MainWindow` 已经有引导和规划的落点，鬼影可以先挂在一块命名区域上，用契约测试钉住「非模态、不改执行状态、可忽略」。拆壳是呈现边界的整理；若先拆壳，AI 表面会被一场大范围视觉树改动挡住，并且要在新壳上再做一次。

原 Fluent 第 1、2 步（材质探测、语义 Token）也不是鬼影的功能前置。鬼影先用现有画刷；Token 迁移时再换皮。

原 Fluent 第 3 步执行时，把步骤 6 的命名区域收进壳宿主（内容宿主或紧邻它的非模态槽）。该步的验收在 11-23 原文之外增加这一条，见步骤 9。

## 3. 状态快照（截至 2026-12-11）

| 项 | 状态 | 证据 |
| --- | --- | --- |
| AI 优先这一顺序 | 已决定 | 用户 boyuan，2026-11-29；设计记录于介入方向文档 |
| AI 为默认关闭的事件驱动可选场务层 | 已决定且规范已套用 | 用户 2026-12-11；`PRODUCT_SPEC` §5、`IMPLEMENTATION_PLAN` §1 |
| 引导侧鬼影 | 已决定不显示 | 用户 2026-12-11；建议只在规划模式 |
| 频率 / 遥测表 / 隐私 / 摩擦类型等 | 已决定 | 介入方向 §11 |
| Fluent 四项视觉决定 | 仍锁定 | 11-23 §3 |
| 第一性原理瘦身与 160 项测试基线 | 已完成 | commit `5e387ff`、`8ab2818`（当前树仍为 160 个 `[Fact]`/`[Theory]`） |
| 本队列 | 待执行 | §6，按 1→15 |

## 4. 统一前进规则

**产品红线：** `activeRouteId` 唯一真相；引导模式不出现路线选择；捕获不改执行状态；暂停必有完整返回锚点；归档可逆，删除要显式确认；本地离线可用。AI 关闭或不可达时，这些流程与今天一致。

**场务红线：**

- AI 不完成、不勾选、不归档、不删除、不切换路线，不改 `currentStepId`、完成标记、快照和捕获原文。
- 沉默窗口不调用提供者。材料不足则沉默。
- 建议未采纳不是步骤。采纳走与 `UpdateRoute` 相同的不变量，且不改 `ExecutionState`。
- 提示不是模态对话框。忽略不产生惩罚，也不挡住完成。
- 默认关闭。
- 遥测不推断引导模式，不进入回顾时间线。

**工程红线：**

- `ExecutionSession` 仍是唯一写入口。不新增变体命令。
- 提供者只加一个接口、一个空实现、一个测试假实现。不实现具体供应商，不做工厂层次。
- 行为事件和待采纳建议进同一 SQLite 文件，不另开数据库。
- 样式仍只准备一套语义 Token（Fluent 步骤内完成）。搜索不得再次触发无关面板的全量重建。

**波次纪律：**

- 严格按 §6 的 1→15。每步一个原子提交，提交信息使用该步指定的句子。
- 每步结束运行该步写出的测试命令，全绿才提交。失败或新增警告先修，不留给后一步。
- 回滚边界 = revert 最近一个原子提交。
- 不改任务范围外的脏文件。
- 方向上的新想法写进介入方向文档的开放问题，或记入 `docs/UI_FIX_BACKLOG.md`，由用户拍板后再改本队列。

## 5. 步骤 6 之后每一步都要守住的表面

Fluent 各步在自己的验收之外，还要满足：

- 步骤 6 的契约测试继续通过。
- 鬼影只在规划侧；不被改成对话框；引导模式始终没有鬼影，也没有第二个主动作。
- 呈现层不直接改执行状态。采纳、划掉、完成、暂停、捕获仍走 `ExecutionSession`。

## 6. 任务队列（15 步）

- [x] 1. 行为遥测与存储。
  目标：把介入判断要用的本地事实记下来，重启还在，且任何记录动作都不改执行状态。
  范围：`src/ExecutionContinuity.Domain`、`src/ExecutionContinuity.Persistence`、`ExecutionSession`。新增独立于 `HistoryEvent` 的追加型行为事件（步骤被引导展示、规划侧保存了对未完成步骤的编辑；预留延期种类但不在没有用户动作时发射）。同一 SQLite 文件新表。不新增跳过步骤的转换。不调用网络。
  验收：记录和恢复之后，`activeRouteId`、`currentStepId`、生命周期、完成标记、快照、捕获原文都不变；存储失败不报告已记录；`HistoryEvent` 的五种种类不增加；回顾不读这张表；纯函数能算出距上次完成的分钟、自上次完成以来的编辑次数、近期完成次数。阈值不在本步写成产品决定。
  测试：先写失败的 Domain 测试，再写 Persistence 往返。命令：`dotnet test tests/ExecutionContinuity.Domain.Tests/ExecutionContinuity.Domain.Tests.csproj --no-restore` 与 `dotnet test tests/ExecutionContinuity.Persistence.Tests/ExecutionContinuity.Persistence.Tests.csproj --no-restore`，然后 `dotnet test ExecutionContinuity.slnx --no-restore`。失败用例：存储抛错时内存中的执行状态与事件都保持原样。
  提交：`feat(domain): 记录不改执行状态的行为遥测`

- [x] 2. 沉默优先的介入状态机。
  目标：只用本地事实决定沉默、冷启动、停滞或收尾。沉默优先。本步不调用模型。
  范围：Domain 纯函数。输入为行为事实、当前步骤结构、可注入阈值。谓词按方向文档 §4 的顺序互斥。缺数据返回沉默。收尾对着刚被用户完成的那一步，不套到新的当前步骤。任何显式完成都打开收尾窗口（方向 §11.5）。停滞里的延期先统计该步骤的暂停次数（方向 §11.6）。
  验收：稳定推进只能得到沉默；冷启动、停滞、收尾的正例互不重叠；刚完成一步时新的当前步骤不是收尾对象；阈值换一组常量时路由规则仍成立。
  测试：Domain 表驱动测试覆盖五条顺序和「缺数据 → 沉默」。命令同步骤 1 的 Domain 项目，并跑全量 `dotnet test ExecutionContinuity.slnx --no-restore`。
  提交：`feat(domain): 加入沉默优先的介入状态机`

- [x] 3. 四种动作枚举。
  目标：模型的唯一出口是 `SILENT`、`MICRO_SPLIT`、`UNBLOCK`、`REINFORCE`。窗口不允许的结果降为沉默并丢弃载荷。
  范围：Domain 类型与校验函数。`MICRO_SPLIT` 最多 3 条候选，每条含动作、完成标准、不做边界，其中一条标记为约 5 分钟起步。`UNBLOCK` 是一份草稿或模板，不是成品。`REINFORCE` 只含刚完成动作和进度差的短文本，不含分数、连续次数、建议列表。冷启动允许 `MICRO_SPLIT`；停滞允许 `MICRO_SPLIT` 或 `UNBLOCK`；收尾只允许 `REINFORCE`；沉默窗口只有 `SILENT`。本步不写路线、不调用提供者。
  验收：超条数、缺字段、错窗口都变成 `SILENT` 且无载荷；合法载荷原样保留；校验函数不修改 `AppState`。
  测试：Domain 单测覆盖四种合法形状和上述拒绝。全量 `dotnet test ExecutionContinuity.slnx --no-restore`。
  提交：`feat(domain): 将介入输出限制为四种动作`

- [x] 4. 不能改写执行状态的待采纳建议。
  目标：建议以待采纳状态存在；采纳和划掉都是显式用户动作；任何建议路径都不能完成、归档、切换或勾选。
  范围：Domain + Persistence + `ExecutionSession`。建议挂在路线或步骤上，含种类、载荷、`Pending` / `Adopted` / `Struck`。创建建议不调用完成、归档、选择活动路线或捕获。划掉只改建议状态。采纳通过与 `UpdateRoute` 相同的不变量插入未完成步骤：保留当前步骤和受保护的返回锚点步骤，不改 `ExecutionState`，不把新步骤标成已完成。忽略 = 保持 `Pending`。收件箱原文和整理稿不因建议改变。
  验收：创建、划掉、忽略前后执行状态字节级语义不变（标识、生命周期、完成标记、快照、捕获）；采纳后新步骤未完成且当前步骤仍是原来的那一步；试图采纳掉受保护锚点或当前步骤的更新被拒绝；重启后建议仍在；一次采纳是一次已确认的存储写入。
  测试：Domain 不变量测试 + Persistence 往返 + 失败存储不确认成功。全量 `dotnet test ExecutionContinuity.slnx --no-restore`。
  提交：`feat(domain): 增加不能改写执行状态的待采纳建议`

- [x] 5. 提供者接口与空实现。
  目标：后端可替换，默认不离开本机；关闭或失败时路由器不外发上下文。本步不依赖 WinUI。
  范围：接口、空实现和路由器放在 Domain（步骤 3 的动作类型复用）。接口只接收已最小化的请求，不接收整个 `AppState`。`NoOp` 返回 `SILENT`。测试假实现放在测试项目。路由器：未启用、窗口为沉默、或提供者抛错时不得调用提供者，结果为 `SILENT`。启用开关默认关，作为与语言偏好同类的应用设置写入 `AppState` 并经现有 SQLite 往返；切换开关不改执行状态。不在本步改 `ExecutionSession` 或 XAML。不实现 HTTP、本地模型进程或密钥存储。
  验收：默认关闭时，若假实现被调用则测试失败；开启且窗口匹配时才调用一次；提供者异常不改变执行状态，也不留下已采纳建议；开关往返不改 `activeRouteId`。
  测试：Domain 与 Persistence。命令同步骤 1，并全量 `dotnet test ExecutionContinuity.slnx --no-restore`。
  提交：`feat(domain): 加入默认关闭的介入提供者缝`

- [ ] 6. 最小的鬼影与待采纳表面。
  目标：人在**规划模式**能看见待采纳建议并采纳或划掉；看不见模态框；**引导模式不显示鬼影**，可执行动作仍只有一个。
  范围：现有 `MainWindow` 规划路线详情上的一块命名区域，加上只负责这块区域的呈现类型。规划路线详情列出鬼影条目，采纳与划掉是两个明确动作，采纳前步骤列表不变。按 2026-12-11 决定：引导模式不显示建议、不增加选择、不出现第二个动作；鬼影只在规划侧。禁止为 AI 新增 `ContentDialog` 或 `MessageDialog`。AI 关闭时区域不出现。捕获抽屉的上下文锁不变。
  验收：关闭 AI 时界面无建议入口；打开后鬼影只在规划详情、不是已保存步骤；引导模式无鬼影且仍只有原来的一个可执行动作；划掉和忽略后可以照常完成当前步骤；完成、暂停、捕获的失败路径仍保留原状态；命名区域是单点，便于步骤 9 整块挪走。
  测试：App 契约测试断言无 AI 对话框、规划侧鬼影控件存在且采纳按钮通向会话命令、引导树中不存在该命名区域；沿用现有执行状态测试证明呈现动作不改状态。命令：`dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore`，再全量 `dotnet test ExecutionContinuity.slnx --no-restore`。真机截图留到最终验证波；没有窗口时不得把契约通过写成手工验收通过。
  提交：`feat(ui): 用鬼影显示待采纳建议`

- [ ] 7. 原 Fluent 1。窗口呈现、启动与材质能力缝：钉死有效宽度（desktop > 720、compact <= 720、sequential <= 390、最小布局 320），替换 `CompactPlanningBreakpoint = 860`，390/320 DIP 用仅测试可注入的宽度，用户窗口物理最小尺寸保持 480×320；探测 Mica/Acrylic，不可用时不透明回退。
  目标：在改视觉之前有可测的平台决定，且不改用户可见的最小窗口。
  范围：与 11-23 §5 步骤 1 的文件相同。不改领域 / 会话 API，不动步骤 1–6 的执行语义。
  验收：与 11-23 §5 步骤 1 的 Acceptance 相同。
  测试：与 11-23 §5 步骤 1 的 QA 相同，并保持全量测试绿色。
  提交：`test(ui): establish material fallback and responsive width baseline`

- [ ] 8. 原 Fluent 2。用一套 Fluent 语义 Token 替换散落的 Direction C 字面量，建立 Mica / 内容层 / Acrylic 的分层契约。
  目标：只有一套资源词汇；整面半透明和第二个主操作会让契约失败。
  范围：与 11-23 §5 步骤 2 相同。步骤 6 的鬼影使用这套 Token，不另起调色板。
  验收：与 11-23 §5 步骤 2 相同，且鬼影不是 Acrylic 卡片墙。
  测试：与 11-23 §5 步骤 2 的 QA 相同，并跑全量测试。
  提交：`refactor(ui): establish fluent resource and contract baseline`

- [ ] 9. 原 Fluent 3。把 `MainWindow` 的视觉树拆成壳、模式切换、内容宿主、底部捕获、设置/浮层。
  目标：壳边界可维护，已有流程的会话命令不变。
  范围：与 11-23 §5 步骤 3 的文件相同。额外：步骤 6 的命名鬼影区域进入壳的宿主，不复制一份，不改成对话框。
  为何在步骤 6 之后：拆壳不是鬼影的功能前置，见 §2。它是鬼影的宿主。
  验收：11-23 §5 步骤 3 的全部验收；鬼影仍在、仍非模态、引导仍只有一个可执行动作；每个原有点击仍到达同一个会话操作。
  测试：11-23 §5 步骤 3 的 QA，加上步骤 6 的契约。`ExecutionContinuity.UiFixture.FailSave` 证明捕获写入失败时浮层、文本和状态都不变。
  提交：`refactor(ui): separate application shell responsibilities`

- [ ] 10. 原 Fluent 4。引导表面：单一动作、无活动路线、卡住与备选、暂停、命令层级。
  目标：当前动作仍是最强内容；状态隔离不变。
  范围：与 11-23 §5 步骤 4 相同。引导模式不挂载鬼影区域，不增加建议或第二主动作。`REINFORCE` 不得加庆祝、音效、分数或插入页；确认仍在持久化成功之后。
  验收：与 11-23 §5 步骤 4 相同，且引导树中无待采纳建议控件。
  测试：与 11-23 §5 步骤 4 的 QA 相同。不引入未批准的暂停交互改版。
  提交：`refactor(ui): rebuild fluent guide focus surface`

- [ ] 11. 原 Fluent 5。规划壳与目的地导航，保留任务、路线、收件箱、回顾、归档、设置的边界。
  目标：桌面与窄宽度都能导航，且导航不改路线状态。
  范围与验收、测试：与 11-23 §5 步骤 5 相同。导航不打开 AI 菜单，不改变活动路线。
  提交：`refactor(ui): align planning shell with fluent navigation`

- [ ] 12. 原 Fluent 6。路线与收件箱的列表 / 详情 / 显式编辑。
  目标：桌面并排、窄屏列表到详情、显式编辑、锚点受保护、捕获原文保留。
  范围：与 11-23 §5 步骤 6 相同。路线详情中的鬼影列表跟着详情走，窄屏返回后仍在；鬼影不是常驻编辑表单。
  验收：与 11-23 §5 步骤 6 相同，外加未采纳建议不出现在已保存步骤里。
  测试：与 11-23 §5 步骤 6 的 QA 相同。
  提交：`refactor(ui): rebuild routes and inbox workspaces`

- [ ] 13. 原 Fluent 7。设置、归档、捕获与语言。
  目标：语言即时切换且不改写用户内容；归档可逆；捕获恢复原上下文。
  范围：与 11-23 §5 步骤 7 相同。AI 开关若已在步骤 5 持久化，设置页只提供这一个开关，不把供应商配置塞进本步。
  验收：与 11-23 §5 步骤 7 相同；切换语言不改建议载荷里的用户原文。
  测试：与 11-23 §5 步骤 7 的 QA 相同。
  提交：`refactor(ui): standardize fluent utility and overlay surfaces`

- [ ] 14. 原 Fluent 8。720 / 390 / 320、DPI 与无障碍。
  目标：窄窗是重排而不是把桌面缩小。
  范围、验收、测试：与 11-23 §5 步骤 8 相同。规划侧鬼影在 320 宽度不横向裁切；引导仍只有一个可执行动作且无鬼影。
  提交：`test(ui): verify fluent responsive and accessibility contracts`

- [ ] 15. 原 Fluent 9。文档与验收迁移。
  目标：以后的 UI 工作只有一套 Fluent 设计与验收描述。
  范围：与 11-23 §5 步骤 9 相同。本步更新被 Fluent 取代的 Direction C 描述。不在本步把介入方向 §9 起草稿写进 `PRODUCT_SPEC.md`；规范正文套用等用户确认后另开文档提交。
  验收：与 11-23 §5 步骤 9 相同，且文中指向本队列与 11-23 保留文件的链接一致。
  测试：仓库内搜索过时的视觉指令和互相矛盾的断点；`git diff --check`；全量测试。
  提交：`docs(ui): document fluent design and responsive acceptance`

## 7. 最终验证波

全部通过才算本队列完成。

- [ ] F1. 逐步核对：每步都有目标、范围、验收、测试和指定提交信息；没有步骤放宽产品红线或场务红线。
- [ ] F2. `dotnet test ExecutionContinuity.slnx --no-restore` 与 `dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal`。拒绝陈旧契约、第二套壳入口、呈现动作改写执行状态、沉默窗口仍调用提供者。
- [ ] F3. 发布窗口探针与隔离 fixture：720、390、320 以及 100/125/150% DPI。查看引导（无鬼影）、规划路线详情（AI 关闭 / 打开两种鬼影）、收件箱、捕获、设置、归档。证据放在 `.ui-review/`。没有窗口的环境只记录「未做」，不记成通过。
- [ ] F4. 范围核对：Mica/Acrylic 只用在计划中的位置；没有玻璃卡片墙、没有自动选路线、没有模型勾选；默认关闭时核心流程不依赖网络。

## 8. 协作约定

- **本文件已 superseded。** 开工前读 `docs/plans/2026-12-12-electron-shell-migration-roadmap.md`，只领该队列最早的未完成步骤。不要从本文件或 11-23 另开并行队列。
- 改变已批准的 §11 工程约定或新队列顺序，须先改介入方向文档 / Electron 路线图并经用户确认。小问题按最小改动自行决策并记入常量注释或测试名。
