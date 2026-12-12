# Daily 介入方向 —— AI 只做场务（2026-11-29）

> 本文记录用户 boyuan 在与 Gemini 的规划会话里确定、并要求写入仓库的介入设计，再映射到 Daily 已有概念。
> 用户已决定：AI 优先，把 AI 集成在路线图里提前。执行队列现以 [`2026-12-12-electron-shell-migration-roadmap.md`](2026-12-12-electron-shell-migration-roadmap.md) 为准（[`2026-11-29-ai-first-roadmap.md`](2026-11-29-ai-first-roadmap.md) 已标明 superseded；其已完成的地基步骤 1–5 仍有效）。
> 产品行为的现行权威仍是 `docs/PRODUCT_SPEC.md`、`docs/ACCEPTANCE.md`、`docs/IMPLEMENTATION_PLAN.md`。§9 建议改句已于 2026-12-11 用户批准后套入规范正文。§11 中标为已决定的工程约定按原文推进；未列出的细节按最小改动自行取临时约定并记入测试名或常量注释。

## 1. 决定状态

| 项 | 状态 |
| --- | --- |
| 路线图改为 AI 优先，Fluent 九步后移、不删除 | 已决定（用户，2026-11-29） |
| 本文的场务原则、三个时机窗口、三层深度、四种动作 | 方向已记录，供队列实现；不改写现行规范正文 |
| AI 调整为「默认关闭、关闭或不可达时应用完整可用、事件驱动的可选场务层」；仍不得完成 / 勾选 / 归档 / 改执行状态 | 用户已决定（2026-12-11）；规范正文已套用（同日批准） |
| 引导模式是否显示鬼影 / 环境建议 | 用户已决定（2026-12-11）：**不显示**；建议只在规划模式；引导保持唯一可执行动作 |
| 频率、提供者地基、隐私默认、遥测存储、摩擦类型 | 用户已决定（2026-12-11）：见 §11 已决定条目 |

## 2. 原则

AI 是场务，不是做事的人。用户保留最后一次勾选。奖励信号来自这次由人亲手完成的确认，不来自模型代劳。

场务可以准备、拆开、起草、核对事实。场务不可以：

- 完成步骤、勾选、跳过、替换当前步骤；
- 归档或删除路线、步骤、收件箱、快照；
- 改 `activeRouteId`、`currentStepId`、路线生命周期、步骤完成标记、已有执行快照；
- 把捕获写成路线，或改写捕获原文；
- 在引导模式里列出路线、任务、优先级或一组可选项；
- 从行为、医疗信息或任何个人信号推断引导模式，或判断用户的身心状态。

模型最多交到一个可动手的预状态，然后必须把笔交还。预状态的例子：最多 3 条候选子步骤，或大约六成的草稿。交还之后不再自动追问，也不进入代理循环。

## 3. 映射到 Daily 已有概念

| 设计说法 | Daily 里已有的东西 | 归类 |
| --- | --- | --- |
| 清醒时写好的路线 | `Route`：有序步骤，生命周期 `draft` / `active` / `paused` / `completed` / `archived` | 已有。路线是准备好的执行顺序，不是另一套「史诗」实体 |
| 可执行的下一步 | 活动路线上第一条未完成 `Step` 的 `Action`。规划里的「任务」是步骤的投影，不另存完成状态 | 已有 |
| 完成定义（DoD） | `Step.CompletionStandard` | 已有 |
| 不做边界 | `Step.DoNotDo` | 已有 |
| 卡住时的唯一备选 | `Step.FallbackAction`，可空，至多一条。完成备选后回到原步骤，不完成原步骤 | 已有 |
| 勾选 | `CompleteCurrentStep`：只有用户对当前正常动作、对照完成标准作出的显式完成 | 已有。AI 不能调用 |
| 前台真相 | `ExecutionState.ActiveRouteId` 与 `CurrentStepId` | 已有 |
| 暂停与换路线时的上下文 | `ExecutionSnapshot`（返回锚点）。没有备注也要写完整锚点 | 已有。回忆上下文先读锚点，不另做一套 AI 记忆 |
| 打断时记下的想法 | `CaptureEntry`：不可变 `RawText` + 时间戳；整理稿是单独的 `OrganizedText` | 已有。捕获只许新增收件箱条目 |
| 执行事实 | `HistoryEvent`：`RouteStarted`、`RouteResumed`、`StepCompleted`、`RouteCompleted`、`Paused`。追加写入。回顾只读这些事实 | 已有 |
| 粒度：史诗还是原子动作 | 只有「路线 → 有序步骤」。没有父子步骤，没有时长字段 | 新的呈现可以是待采纳子步骤；不新增第二套执行实体 |
| 摩擦类型：含糊 / 望而生畏 / 琐碎 | 无此字段 | 新增，待确认。不得写成对用户的诊断 |
| 延期或反复跳过 | 没有跳过转换。离开的现成动作是暂停 | 新增信号，见 §11。跳过不得完成或换掉当前步骤 |
| 距上次勾选的分钟、近期完成次数 | 可由 `HistoryEvent` 的时间推导，不单独存指标 | 派生量。不得画成连续打卡或分数 |
| 改了多次仍无进展 | `UpdateRoute` 不写历史 | 新增行为事件 |
| 待采纳 / 鬼影建议 | 无 | 新增。未采纳之前不是 `Step` |
| 介入窗口与动作枚举 | 无 | 新增 |
| 模型提供者 | 无实现。规范已写默认可关的事件驱动场务层；地基步为空实现 / 假实现 | 新增缝，见 §9 |

规划模式负责写入路线：步骤、完成标准、不做边界、备选动作。引导模式只读活动路线的一个可执行动作，并允许完成、暂停、捕获、报告卡住。捕获成功后回到原来的当前动作。

## 4. 介入时机

时机是事件驱动的状态机，只有三个可以开口的窗口。人在稳定往前走时，AI 保持沉默。沉默的优先级最高。

只有行为事实越过阈值，才允许把上下文交给模型。窗口判断本身用本地事实，不调用模型。材料不够时结果是沉默。

| 窗口 | 何时成立（建议谓词，阈值待确认） | 允许准备的东西 |
| --- | --- | --- |
| 冷启动 | 路线或步骤已经在，但还没开始；或完成标准为空；或动作文本长过可配置上限 | 拆开、补上完成标准 |
| 停滞 / 空转 | 已经开始，并且：距上次进展超过时间阈值，或同一未完成步骤被反复保存仍未完成，或同一步骤上的暂停（及日后的显式延期）次数达到阈值 | 一个五分钟起步动作，或一份草稿脚手架 |
| 收尾 | 用户刚刚勾完一步或走完一条路线。暂按「任何一次显式完成」计，不另推断哪一步算关键 | 一句基于事实的确认 |

建议的互斥顺序，避免两个窗口同时响：

1. 正在稳定推进（已开始、未过停滞阈值、没有空转）→ 沉默。这条压过其余读法。
2. 否则，若刚完成的那一步还在收尾窗口内 → 收尾。收尾对着刚完成的步骤，不套到新的当前步骤上。
3. 否则，若当前步骤符合冷启动 → 冷启动。
4. 否则，若当前步骤符合停滞 → 停滞。
5. 否则 → 沉默。

稳定推进的整段工作时间里不发提示、不发请求。收尾只占勾选之后的短窗口，不把工作过程变成连续解说。

遥测不得用来切换引导 / 规划，不得推断引导模式。

## 5. 介入深度

脚手架原则：AI 搭到人能接手的程度，然后停止。人编辑、排序、取舍、勾选。

| 层 | 动作枚举 | AI 交到哪里 | 人留下什么 |
| --- | --- | --- | --- |
| L1 拆开并写清 | `MICRO_SPLIT` | 最多 3 条候选子步骤，每条都是约 15 分钟内能做完的原子动作，并带上完成标准。其中一条标明约 5 分钟的起步动作 | 改字、排序、挑选。未点采纳就不是路线步骤 |
| L2 备料 | `UNBLOCK` | 草稿、模板或参照，大约六成，够开始写关键产出 | 审阅并自己完成关键产出 |
| L3 核对并确认 | `REINFORCE` | 短句：刚做完的动作、进度差（例如第 2 / 5 步）。只陈述已保存的事实 | 勾选权始终在人。模型不代点 |

`SILENT` 不是第四层深度。它表示本轮不生产载荷。

L3 占用的是现有的、持久化成功之后才出现的短确认，不新增庆祝、音效、分数或「继续」按钮。完成失败时原来的动作保持不动，也不发确认。

## 6. 任务数据

判断和提示只用下面三类任务数据。

| 数据 | 用途 | 落点 |
| --- | --- | --- |
| 粒度 | 区分「整段路线还太大」和「这一步已经能做」 | 已有结构够用：路线对步骤。原子化的结果是待采纳步骤，不新开史诗类型 |
| 摩擦类型 | 含糊、望而生畏、琐碎，用来选 L1 还是 L2 | 新字段，待确认。可由模型在窗口已打开时提出，人可改；不作为用户画像 |
| 完成定义 | 怎样算这一步做完 | 已有 `CompletionStandard`。L1 负责补空的完成标准，仍等人采纳 |

不做边界和备选动作继续用人已写的原文。模型可以在候选步骤里起草这两项，采纳前不覆盖原步骤。

## 7. 提示词四层

一次请求由四层组成。第一层永远在。第二层和第三层只在窗口不是沉默、且用户已打开 AI 时发送。第四层限制模型的出口。

1. **系统约束。** 场务身份；禁止改执行状态；禁止诊断和医疗推断；引导模式仍只有一个可执行动作；不覆盖捕获原文；不输出路线菜单；必须交还；不确定就 `SILENT`。
2. **行为遥测。** 最小化的数，不是整库。例如：距上次勾选的分钟、本步骤延期或暂停次数、自上次完成以来的编辑次数、近期完成次数。不发送其他路线的清单，不发送连续打卡文案。
3. **任务上下文。** 当前步骤的动作、完成标准、不做边界、已有备选、路线标题、步骤位置。捕获原文只有在这次介入明确针对该条收件箱、且用户已允许时才进入。
4. **动作空间。** 模型先返回一个结构化枚举，再带该枚举允许的载荷：
   - `SILENT`：无载荷；
   - `MICRO_SPLIT`：一条 5 分钟起步动作，另可有至多两条候选，总数不超过 3；
   - `UNBLOCK`：点子或草稿脚手架；
   - `REINFORCE`：勾选已经发生之后的短确认，具体、就事论事。

窗口不允许的枚举、缺字段、超过条数，一律丢弃并视为 `SILENT`。沉默窗口不调用提供者。

## 8. 摩擦

去掉坏摩擦：为了开工而先排序、面对空白页、换回一条路线时重新回忆上下文。

- 排序：引导模式继续不提供路线或优先级选择。候选顺序只出现在待采纳建议里，人可以改。禁止跨路线的自动优先级。
- 空白页：冷启动或停滞时用 L1 / L2 给起步动作或草稿。
- 换路线时的回忆：仍以已保存的返回锚点为准。AI 不替代锚点，也不成为恢复的条件。

留下好摩擦：

- 勾选永远由人触发，并保留一次短暂的确认。确认出现在持久写入成功之后。
- AI 建议的步骤处于待采纳 / 鬼影状态，直到人采纳或划掉。禁止静默写入路线。
- 鬼影文字只出现在规划模式；禁止模态对话框；引导模式不用环境提示承载建议。
- 忽略的代价是零：不扣进度、不反复弹、不挡住完成、暂停或捕获。保持未采纳即可，不必先处理建议才能继续。

## 9. 离线、本地与提供者缝

现行产品是离线本地应用。MVP-0 到 MVP-2 必须在没有 AI、没有网络时完整可用。这条继续有效。

AI 是可选层：

- 默认关闭。
- 关闭、未配置或调用失败时，完成、暂停、捕获、卡住、恢复、规划编辑都与今天一致。
- 失败不得显示成「建议已采纳」或「动作已完成」。

提供者缝（产品姿势已决定；具体供应商仍开放，见 §11）：

- 一个接口，例如只含「根据已最小化的请求返回结构化动作」。接口与空实现放在领域层，不引用网络或供应商 SDK，这样无窗口环境也能测。
- 默认实现是空操作，固定返回 `SILENT`。测试用假实现返回写死的动作。
- 本地模型或远程模型都从这一个接口接入，由用户以后配置。队列的地基步不实现具体供应商，也不为每种供应商做工厂层次。
- 这是对工程守则「不为尚未发生的场景加接口」的一次明确例外，范围只到这一条缝和空实现 / 假实现。

隐私默认值（用户已决定，2026-12-11）：

- 选择加入。默认没有任何任务文本离开本机。
- 关闭时不组装外发载荷。
- 打开后，一次请求只含 §7 的最小化材料，不含整份数据库、其他路线菜单或不相关的捕获。
- 应用须能向用户说明这次会离开本机的字段。密钥由用户配置，不写进仓库。
- 应用本身不因 AI 要求账号或云同步。

### 规范修订：已决定姿势与建议改句

**已决定（用户，2026-12-11）：** AI 是默认关闭的事件驱动可选场务层；关闭、未配置或不可达时，完成 / 暂停 / 捕获 / 卡住 / 恢复 / 规划编辑须与今天一致、完整可用；AI 仍不得完成、勾选、归档、删除或改写执行状态（含 `activeRouteId`、`currentStepId`、生命周期、完成标记、快照、捕获原文）。它不是「只有人点了分解按钮才许出现」，也不是自动完成、自动选路线或自动优先级。

**已套用（用户批准，2026-12-11）：** 下列改句已写入 `PRODUCT_SPEC.md` 与 `IMPLEMENTATION_PLAN.md`。下文保留对照，便于追溯。

#### 建议改句：`PRODUCT_SPEC.md` §5 MVP Scope

现行：

> MVP-3 may add user-triggered AI decomposition.
>
> MVP-0 through MVP-2 must work without AI or network access. Accounts, cloud synchronization, gamification, points, statistics, automated prioritization, notification campaigns, medical claims, and automatic mental-state recognition are out of scope.

建议改为：

> MVP-0 through MVP-2 must work without AI or network access. An optional, default-off, event-driven field-ops AI layer may exist alongside those phases: when it is disabled, unconfigured, or unreachable, complete, pause, capture, stuck, resume, and planning edit flows remain fully usable and identical to the non-AI product. The layer must never complete, check off, archive, delete, switch routes, or rewrite execution state (`activeRouteId`, `currentStepId`, lifecycle, step completion, snapshots, or capture raw text). User-triggered AI decomposition may still appear as an additional planning aid; neither form is a prerequisite for MVP-0 through MVP-2. Accounts, cloud synchronization, gamification, points, statistics, automated prioritization, notification campaigns, medical claims, and automatic mental-state recognition remain out of scope.

#### 建议改句：`IMPLEMENTATION_PLAN.md` §1 Confirmed Product Decisions

现行：

> - AI, if added, is user-triggered MVP-3 only and is not a prerequisite for MVP-0 through MVP-2.

建议改为：

> - AI, if present, is an optional default-off event-driven field-ops layer and is not a prerequisite for MVP-0 through MVP-2. Disabled or unreachable AI must leave core flows fully usable. AI must never complete, check off, archive, or rewrite execution state. Explicit user-triggered decomposition may still be offered later as a planning aid.

#### 建议改句：`IMPLEMENTATION_PLAN.md` §2 MVP-3 标题与条目

现行标题 `MVP-3: User-Triggered AI Decomposition` 可保留为「规划侧显式分解」增量，并在段首加一句：

> The default-off event-driven field-ops layer (telemetry, silence-first windows, four actions, pending suggestions, provider seam) may land before or beside this phase; it does not replace the rule that AI never alters execution state without explicit user adoption in planning.

#### 建议同步：`AGENTS.md` 范围守则（可与套用提交一并改，或先改 Context 句）

- 「不要自动 AI」收窄为：不要自动改执行状态、不要自动优先级、不要在沉默窗口呼叫模型。
- 「User-triggered AI decomposition is an optional MVP-3 capability only」改为与上文同一姿势：可选、默认关闭、事件驱动场务层；早期阶段不可依赖；关闭或不可达时应用完整可用。
- 数据保护句保持不变：AI 输出不是删除或覆盖用户数据的理由；捕获原文不被模型覆盖。

## 10. 与现行红线的衔接

下列红线不因本文放宽：

- `activeRouteId` 是唯一前台真相；无活动路线是合法且必要的状态。
- 最后一步完成后清空活动路线，不自动激活另一条。
- 切换活动路线只发生在规划模式，且先写入旧路线的完整锚点。
- 捕获只新增收件箱条目。
- 归档可逆；删除要人明确发起并确认。
- 无备选的卡住流程仍是一句话障碍 + 暂停锚点 + 返回或稍后继续。模型不另写一篇建议。
- 不做积分、连续打卡、排行榜、通知轰炸、分析仪表盘。近期完成次数只作为提示词里的数，不画成连续记录。

已决定的呈现边界（用户，2026-12-11）：

- 引导模式**不显示**鬼影或环境建议行；可执行动作始终只有原来的那一个。
- 待采纳 / 鬼影建议**只**出现在规划模式（路线详情）。采纳与划掉只在规划模式，且走规划编辑不变量：保留当前步骤和受保护锚点，不改 `ExecutionState`。
- `REINFORCE` 若呈现，只占用既有的、持久化成功之后的短确认，不在引导里新增建议表面或第二主动作。

## 11. 已决定的工程约定与剩余细节

下列条目用户已于 2026-12-11 批准（含批准「采用临时约定」作为正式约定）。实现与测试按此执行。

1. **频率（已决定）：** 具体数值不在本文件锁死；状态机阈值以**可注入常量**实现，缺数据则沉默。默认初值由实现选定并写在常量旁注释，可日后只改常量。
2. **提供者地基（已决定）：** 队列地基步只做空操作与测试假实现，默认关闭；具体本地/远程模型、密钥位置、失败文案留到接真提供者时再定，不阻塞步骤 1–6。
3. ~~**建议画在哪。**~~ **已决定（2026-12-11）：** 只在规划路线详情；引导不显示鬼影；采纳只在规划模式且不改执行状态。
4. **遥测存在哪（已决定）：** 独立于 `HistoryEvent` 的追加列表，同一 SQLite 文件新表，回顾不展示。保留策略：先无限期保留；若需清理，必须显式用户动作（与删除红线一致），本队列不自动删。
5. **哪一步算「关键」（已决定，取原临时约定）：** 任何一次用户显式完成都打开收尾窗口，不另做关键步骤分类。
6. **「延期 / 跳过」（已决定，取原临时约定）：** 先统计该步骤上的 `Paused`；预留延期事件种类，但没有新的用户动作就不发射。不实现跳过步骤。
7. **规范正文套用（已决定）：** 已按 §9 起草稿写入 `PRODUCT_SPEC` / `IMPLEMENTATION_PLAN`；`AGENTS.md` 范围守则已对齐。
8. **隐私默认值（已决定）：** 选择加入。关闭时不外发；打开后一次请求只含 §7 最小化材料；须能向用户说明离机字段；密钥用户自配、不进仓库；应用不因 AI 要求账号或云同步。
9. **摩擦类型字段（已决定）：** 本期**不**进入任务数据与请求 Schema；不作画像。若日后需要，以可选、人可改、非诊断字段另开修订。

