# UI 视觉评审草案（2026-10-02）

> **状态：已迁移（2026-10-02 主 Agent 复核完成）——本文件保留为历史记录，不得再作为任务来源。**
> 迁移去向：`docs/UI_FIX_BACKLOG.md` 的 **UI-009 ~ UI-013**（已合并）。正式待办以主 backlog 为准。
>
> **主 Agent 更正（重要，勿沿用本文件对应段落）：**
> - 「UI-010：Paused 分组是实现缺口」**不成立** —— 分组与排序已实现（`RouteListPresentation.cs:45-52`、`:59`、`:120`），标签见 `MainWindow.xaml.cs:668`。
> - 「UI-011：Planning 下看不到 Capture 入口」**不成立** —— 底栏与按钮已存在且恒可见（`MainWindow.xaml:461-462`，`Grid.Row=2`）。
> - 「UI-012：同屏两个绿色主按钮」**仅存在于目标设计稿**，当前实现无此冲突；且目标稿本身违反已接受的 `MANUAL_ACCEPTANCE.md:54`（每页仅一个主操作）。
> - 本文件所述的「右侧只读详情」为**目标设计稿**画面，非当前实现；当前实现右栏恒为编辑表单（`MainWindow.xaml:284`、`MainWindow.xaml.cs:1605/1615`）。
> - 证据出处：本草案未记录 §9.2 要求的五项（分支 / 提交哈希 / 工作区路径 / 程序与构建标识 / 视口尺寸），故其截图不得作为「当前实现」证据。
>
> **已确认产品决定（由用户裁定）：** 行内激活收进详情并修订 UI-005 完成标准；详情纳入每步完成标准且当前步骤默认展开；方向 C 视为已确认（仅更新 `UX_DESIGN.md §9`）；授权按 32px / 中性选中 / 圆角 8 修订 Flow 48，作用域全局；新建入口采用独立规划沉浸页；Delete（AC-24 第 5 条款）并入 UI-009。

---

## 评审范围

- 实际 UI 截图：路线详情页（Planning → Routes → 选中某条路线）
- 重设计稿：`redesign-preview.html`（三栏对比：现状 / 路线库 / 独立规划页）
- 参考文档：`PRODUCT_SPEC.md`、`UX_DESIGN.md`、`D1-概念地图与术语表-v1.md`、`UI_FIX_BACKLOG.md`

---

## UI-009：已激活路线的状态展示

### 已观察事实
- 截图中，路线「发布 Daily 0.1 验收脚本」在左侧列表处于选中态，且分组在「当前路线」下。
- 底部操作区仍显示绿色填充、可点击的主按钮「✓ 设为当前路线」。
- 重设计稿（路线库栏）中，该位置仍然是绿色填充主按钮，未做状态区分。

### 已确认产品决策
- active 路线**不显示**可点击的「设为当前路线」按钮。
- active 路线显示只读「当前路线」状态标识。
- draft 和 paused 路线都保留「设为当前路线」按钮，暂不区分「激活路线」与「恢复路线」文案。
- 状态标识放在**路线标题附近**（靠近路线身份信息），不放在底部操作区。

### 实现方向（待复核）
- 标题旁加一个浅绿底色的状态徽标：「● 当前路线」，不可点击、无 hover 态。
- 底部操作区只保留「编辑」「归档」等次操作，不再出现激活按钮。
- 路线切换后状态立即更新，无需重启。

---

## UI-010：路线列表的 Paused 分组

### 已观察事实
- 截图中左侧路线列表分组为：当前路线 / 草稿 / 已完成。
- 重设计稿中调整后的路线库栏，分组仍然是：当前路线 / 草稿 / 已完成。
- `UX_DESIGN.md §4` 明确要求 By status 视图包含 Current、Paused、Draft 三组，且 Paused 是主要分组、按最近暂停时间排序。
- 术语表与产品规格中，路线生命周期包含 `paused` 状态，且有完整的执行快照和返回锚点。

### 已确认产品决策
- Paused 分组是**实现缺口**，不是产品方向调整。
- 保留「已暂停」分组，位置：当前路线之后、草稿之前。
- Paused 路线按**最近有效暂停时间倒序**排列。
- 点击 Paused 路线只选中查看详情，**不自动激活**。
- 列表行内**不提供**直接恢复按钮；激活走详情页底部的「设为当前路线」。
- 无 Paused 路线时，**隐藏整个空分组**，不留占位。
- 已完成路线继续保留在列表中，不自动归档。

### 实现方向（待复核）
- 路线列表分组顺序：当前路线 → 已暂停 → 草稿 → 已完成。
- Paused 路线行显示：标题、保留下一动作、暂停时间、步骤进度。
- 排序依据：最新有效 Execution Snapshot 的时间戳。
- 空分组（无 paused 路线）整体隐藏，不显示分组标题。

---

## UI-011：全局 Capture 固定底部栏

### 已观察事实
- 截图中 Planning 模式下，看不到 Capture（捕获想法）的按钮入口。
- 重设计稿（路线库栏、规划页栏）中，底部也没有出现 Capture 按钮。
- `PRODUCT_SPEC.md §4 Capture Flow` 与 `UX_DESIGN.md §5` 要求：Capture 是全局常驻操作，固定在底部操作栏，Guide / Planning / 无活动路线状态下都可达。
- UI-003 已完成 Capture 抽屉的上下文隔离，但入口位置未在本次设计稿中体现。

### 已确认产品决策
- Planning 模式下使用**固定底部栏**提供 Capture 入口。
- 规划编辑页（Planning 编辑态）下 Capture 仍然可用。
- Capture 行为不变：只能新增 Inbox 条目，不修改 activeRouteId / currentStepId / 路线状态。
- Capture 视觉权重：**低于页面主操作（如保存），高于普通次要操作**。
- Capture 不与页面头部工具栏混排，放在底部固定栏。

### 实现方向（待复核）
- Planning 所有子页面（路线 / 收件箱 / 回顾 / 归档）底部都有固定操作栏。
- Capture 按钮在底部栏中视觉突出程度中等：比文字链接显眼，但不如主按钮醒目。
- 规划编辑页下底部栏同时有 Capture 和保存操作时，保存为主、Capture 次之。

---

## UI-012：主按钮视觉层级

### 已观察事实
- 截图中同一屏幕内有两个绿色填充主按钮：
  1. 顶部右上角：「+ 新建路线」
  2. 底部：「✓ 设为当前路线」
- 重设计稿中，两个按钮仍然都是绿色填充样式。
- 两个按钮视觉权重完全相同，用户不易判断哪个是当前页面的主行动点。

### 已确认产品决策
- Routes 页的「新建路线」是**页面级主操作**，保留填充主按钮样式。
- 「设为当前路线」降为 **outline 次按钮**（白底 + 描边）。
- active 路线只显示状态标识，不显示激活按钮（与 UI-009 一致）。
- 规划页的「保存」、Guide 模式的当前动作，分别保留各自上下文中的主操作地位。
- **不采用**「整张窗口最多一个绿色按钮」的绝对规则——各上下文有各自的主操作。

### 实现方向（待复核）
- Routes 列表页：顶部「新建路线」= 填充主按钮；底部「设为当前路线」= outline 次按钮。
- 规划编辑页：底部「保存」= 填充主按钮；Capture = 次按钮。
- Guide 模式：当前动作 = 视觉焦点；完成按钮 = 主按钮。
- 三个上下文各自独立，不跨页比较。

---

## UI-013：步骤详情的完成标准与边界

### 已观察事实
- 截图中路线详情页的步骤列表只显示动作描述文字（如「跑通 129 项测试」）。
- 看不到每个步骤的完成标准（Completion standard）和不要做边界（Do not do boundary）。
- 重设计稿的路线库栏中，步骤列表同样只有动作描述。
- 产品规格中，Step 实体包含完成标准和不要做边界，是 Guide 模式下的核心上下文。
- 独立规划页（设计稿第三栏）里有这些字段的输入表单，但只读详情页里看不到。

### 已确认产品决策
- Planning 只读详情页**展示完成标准**。
- **当前未完成步骤默认展开**，直接看到完成标准和边界。
- 其他步骤（已完成、未开始）**默认折叠**。
- 「不要做」边界**有内容才显示**，空字段不留占位。
- Fallback（预写回退）**只在 Guide 卡住时显示**，Planning 浏览时不暴露。
- 暂停路线优先使用**有效快照中的上下文**（完成标准、边界等），而不是路线实时数据。

### 实现方向（待复核）
- 步骤列表中，当前未完成步骤下方缩进显示：完成标准（小字灰色）、不要做边界（如有，加前缀或图标区分）。
- 已完成步骤和未开始步骤只显示动作行，点击可展开查看详情。
- Paused 路线进入详情时，上下文内容从最新有效 Execution Snapshot 读取，而非路线当前字段。

---

## 待复核事项（主 Agent 下一步）

1. **代码现状核对**：以上决策与当前实现的差距有哪些？哪些是新增、哪些是修改、哪些是已有逻辑调整？
2. **规格一致性**：决策是否与 `PRODUCT_SPEC.md`、`UX_DESIGN.md` 已有条款冲突？需要同步更新文档吗？
3. **任务依赖**：
   - UI-009（状态标识）与 UI-012（按钮降级）有重叠，是否合并？
   - UI-010（Paused 分组）依赖 UI-005 的路线列表基础，当前完成度如何？
   - UI-011（Capture 底部栏）与 UI-003（Capture 上下文隔离）的边界在哪里？
4. **验收方式**：每个任务的自动化测试 + 手工验证范围如何定？
5. **风险评估**：哪些任务涉及状态模型变更（高风险），哪些是纯样式调整（低风险）？

复核完成后，再生成正式任务条目，合并入主 `UI_FIX_BACKLOG.md`。

---

# 复核结果（2026-10-02）

> 复核范围：对照当前代码实现、产品规格文档，逐条检查已确认决策的差距与矛盾。
> 方法：读取 `MainWindow.xaml`、`MainWindow.xaml.cs`、`RouteListPresentation.cs`、`ExecutionSession.cs`、`Domain/Models.cs`、`CapturePresentation.cs`。

---

## 关键前提发现：截图中的UI布局与当前代码实现不一致

### 已确认事实
- 截图展示的界面是**双栏布局：左侧分组列表 + 右侧只读详情页**（标题、目标、步骤列表、底部操作按钮）。
- 当前代码实现的 Routes 页面是**双栏布局：左侧卡片式列表 + 右侧编辑表单**（"准备一条路线"标题 + 输入框组 + 保存按钮）。
- 截图中的界面更接近 `redesign-preview.html` 里的「路线库（调整后）」设计稿，而非当前运行代码。

### 代码证据
- `MainWindow.xaml:251-341`：RoutesWorkspace 右栏（RouteEditorColumn）放的是 `RouteEditorScrollViewer`，内部是编辑表单（路线标题输入框、项目输入框、动作输入框、完成标准输入框等）。
- `MainWindow.xaml.cs:223-303`：路线列表项是卡片式（Border + CornerRadius=16），每个卡片内直接排列查看/编辑/设为当前/归档等按钮。
- 代码中**不存在**截图里那种"只读详情视图"——右侧永远是编辑表单。

### 与规格的对应条款
- `PRODUCT_SPEC.md §4 Planning Mode`："At standard desktop widths, Routes uses a grouped list and an adjacent route-detail workspace. … Details are read-only by default and require an explicit Edit command before fields or step order can change."
- `UX_DESIGN.md §4 Route List And Detail`："The detail pane is read-only by default. An explicit `Edit` command enables field and step changes."

### 发现的矛盾
- **当前实现与产品规格直接冲突**：规格要求详情默认只读，编辑需要显式触发；但当前代码右侧永远显示编辑表单，没有只读态。
- 之前评审中基于截图提出的很多问题（如底部操作按钮、步骤列表展示等），其实是**设计稿的目标状态**，不是当前代码的现状。
- 这意味着任务的实际工作量和风险需要重新评估。

---

## UI-009：已激活路线的状态展示

### 已确认事实
- 当前代码中，"设为当前"按钮只在 Draft 或 Paused 路线的列表项次要操作区显示，Active 路线本来就不显示这个按钮。
- Active 路线在列表中没有专门的状态标识。

### 代码证据
- `MainWindow.xaml.cs:257-260`：
  ```csharp
  if (route.Lifecycle is RouteLifecycle.Draft or RouteLifecycle.Paused && route.CurrentStep() is not null)
  {
      secondary.Children.Add(RowAction(T("设为当前", "Make current"), route.Id, ActivateRouteButton_Click));
  }
  ```
- `RouteListPresentation.cs:49`：分组包含 `("Current", RouteLifecycle.Active)`。

### 与规格的对应条款
- `PRODUCT_SPEC.md §2`：`activeRouteId` 是唯一前台执行真相。
- `UX_DESIGN.md §4`：路线详情页应显示 lifecycle 状态。

### 发现的矛盾或遗漏
- 无逻辑矛盾。当前代码已经避免了"active路线还显示激活按钮"的问题。
- 遗漏：Active 路线在列表中没有明确的视觉状态标识（只有分组标题能间接区分）。

### 建议
- 任务体量比预想的小：不需要改按钮显示逻辑（已经正确），只需要在 Active 路线的列表项或详情区加一个状态标识。
- 风险：低。

---

## UI-010：路线列表的 Paused 分组

### 已确认事实
- 当前代码中，按状态分组**已经包含 Paused 组**。
- Paused 路线按最近暂停时间倒序排列。
- 空分组会被过滤掉，不显示。

### 代码证据
- `RouteListPresentation.cs:45-61`：`GroupByStatus` 方法定义了 Current / Paused / Draft / Completed 四个分组。
- `RouteListPresentation.cs:116-123`：Paused 路线按 `NewestValidSnapshotFor(route.Id)?.PausedAt` 倒序排列。
- `RouteListPresentation.cs:59`：`.Where(section => section.Routes.Count > 0)` 过滤空分组。
- `MainWindow.xaml.cs:277-292`：Paused 路线有展开/收起返回上下文的功能。

### 与规格的对应条款
- `UX_DESIGN.md §4 Route Grouping Views`："By status: show Current, Paused, and Draft sections. Paused routes are the primary section and are ordered by most recently paused."
- `UI_FIX_BACKLOG.md UI-005`：状态分组与暂停上下文已完成。

### 发现的矛盾或遗漏
- **后端逻辑已完全实现**，与产品决策一致。
- 截图中看不到 Paused 分组，是因为设计稿示例数据里恰好没有 paused 路线，或者截图是旧版本设计。
- UI-005 的依赖已经满足，这个任务不需要重新实现分组逻辑。

### 建议
- 这个任务的实际工作量远小于预期——**功能已经存在**，可能只需要微调展示样式（如分组标题的视觉权重、空分组的处理等）。
- 风险：极低。
- 建议：与 UI-009 合并为"路线列表状态与分组展示优化"一个任务。

---

## UI-011：全局 Capture 固定底部栏

### 已确认事实
- 当前代码中，窗口底部已有固定的 Capture 按钮栏。
- Capture 按钮在所有模式下（Guide / Planning / 无活动路线）都可见。
- Capture 抽屉的上下文隔离已由 UI-003 完成。

### 代码证据
- `MainWindow.xaml:7-11`：根 Grid 有三行，第三行 `Height="56"` 是底部操作栏。
- `MainWindow.xaml:461-468`：`BottomActionBar` 包含 `CaptureFooterButton`，固定在窗口底部。
- `CapturePresentation.cs:26-55`：`CaptureContextLock` 实现了上下文隔离（UI-003 已完成）。

### 与规格的对应条款
- `PRODUCT_SPEC.md §4 Capture Flow`："The capture control remains in a stable bottom action bar across Guide, Planning, and the no-active-route state."
- `UX_DESIGN.md §5 Capture Experience`："It remains in a fixed bottom action bar across Guide, Planning, and the no-active-route state."

### 发现的矛盾或遗漏
- **功能已经完全实现**，与产品决策一致。
- 唯一待确认：Capture 按钮的视觉权重是否符合"低于保存、高于普通次要操作"的要求。当前样式是浅灰底 + 描边，在 Planning 模式下是否足够突出？

### 建议
- 这个任务**大部分已完成**，只需要评估和微调视觉权重。
- 风险：低。
- 与 UI-003 的边界：UI-003 负责抽屉打开时的上下文隔离，本任务负责底部入口的可见性和样式，边界清晰，无重叠。

---

## UI-012：主按钮视觉层级

### 已确认事实
- 当前代码中，Routes 页面**没有**顶部"新建路线"主按钮。
- 路线列表项里的"设为当前"是文字按钮样式，不是绿色填充。
- 编辑表单里的"保存"按钮是主按钮样式。
- Guide 模式下"完成"按钮是主按钮样式。

### 代码证据
- `MainWindow.xaml:331-336`：`SaveRouteButton` 使用 `PlanningPrimaryButtonStyle`。
- `MainWindow.xaml.cs:259`："设为当前"使用 `RowAction` 方法，从样式看是次按钮级别的文字按钮。
- `MainWindow.xaml:80-85`：Guide 模式下 `CompleteCurrentButton` 使用 `PlanningPrimaryButtonStyle`。

### 与规格的对应条款
- `UX_DESIGN.md §2 Visual Priority`："When an active route exists, the current action has the highest visual priority."
- `UX_DESIGN.md §7 Visual Character`："Reserve strong contrast for the current action, capture, and confirmed state changes."

### 发现的矛盾或遗漏
- 无逻辑矛盾。
- 遗漏：Routes 页面缺少"新建路线"的明确主操作入口——当前是直接显示编辑表单作为新建入口，没有独立的按钮触发。
- 产品决策说"新建路线是页面级主操作"，但当前 UI 里没有这个按钮，用户怎么新建路线？可能是默认就显示编辑表单？

### 建议
- 这个任务的实际内容比预想的少：双主按钮冲突在当前代码里不存在（因为本来就只有一个主按钮）。
- 需要补充的是：Routes 页面的"新建路线"入口设计——是顶部按钮触发编辑表单，还是默认显示空编辑表单？
- 风险：低。

---

## UI-013：步骤详情的完成标准与边界展示

### 已确认事实
- 当前代码中，路线列表项里 Paused 路线展开后会显示完成标准、不要做边界、暂停备注、预设备选动作。
- 但**不存在只读路线详情页**——右侧永远是编辑表单。
- 产品规格要求详情默认只读，编辑需要显式触发。

### 代码证据
- `RouteListPresentation.cs:7-16`：`RouteListItem` 包含 `CompletionStandard`、`DoNotDo`、`PauseNote`、`FallbackAction` 字段。
- `MainWindow.xaml.cs:288-291`：Paused 路线展开时调用 `AddPausedContext` 显示这些字段。
- `MainWindow.xaml:284-340`：右侧 `RouteEditorScrollViewer` 永远显示编辑表单，没有只读态切换。

### 与规格的对应条款
- `PRODUCT_SPEC.md §4 Planning Mode`："Details are read-only by default and require an explicit Edit command before fields or step order can change."
- `UX_DESIGN.md §4 Route List And Detail`："The detail pane is read-only by default. An explicit `Edit` command enables field and step changes."
- 术语表 §3.2 Step：每个步骤包含完成标准和不要做边界。

### 发现的矛盾
- **当前实现与产品规格直接冲突**：规格要求详情默认只读，当前实现右侧永远是编辑表单。
- 这是一个结构性布局问题，不是简单的样式调整。

### 建议
- 这是所有任务中**体量最大、风险最高**的一个——需要新增只读详情视图，并实现"只读 ↔ 编辑"的模式切换。
- 风险：高（涉及布局重构和状态管理）。
- 依赖：需要先明确"点击列表项是进入只读详情，还是直接进入编辑"。

---

## 综合结论与任务拆分建议

### 之前的 5 个任务需要重新拆分

| 原编号 | 原主题 | 复核后实际情况 | 建议处理 |
|---|---|---|---|
| UI-009 | 已激活路线状态展示 | 按钮逻辑已正确，只缺状态标识 | 与 UI-010 合并 |
| UI-010 | Paused 分组 | 后端逻辑已完全实现 | 与 UI-009 合并为小任务 |
| UI-011 | Capture 底部栏 | 已完全实现 | 降级为样式微调，可能不需要单独任务 |
| UI-012 | 主按钮层级 | 双主按钮冲突不存在；缺新建入口 | 与只读详情页一起考虑 |
| UI-013 | 步骤详情展示 | 无只读详情页，需要结构性新增 | 单独作为大任务 |

### 建议的新任务拆分

**UI-009：路线列表状态标识与分组展示微调**
- 内容：Active 路线加状态标识；确认 Paused 分组展示符合预期；空分组隐藏逻辑验证。
- 体量：小
- 风险：低
- 推荐等级：A/B

**UI-010：新增只读路线详情视图 + 编辑模式切换**
- 内容：
  - 右侧详情区默认显示只读视图（标题、目标、步骤列表、完成标准、边界）。
  - 点击"编辑"按钮切换到编辑表单模式。
  - 步骤列表中当前步骤默认展开完成标准，其他步骤折叠。
  - 底部操作区：编辑（次按钮）、归档（次按钮）；active 路线显示状态标识而非按钮。
  - Routes 页面顶部加"新建路线"主按钮，触发新建编辑表单。
- 体量：大
- 风险：高
- 推荐等级：B/C
- 依赖：无（但与 UI-009 有UI重叠）

**UI-011：Capture 底部栏视觉权重微调**
- 内容：确认 Planning 模式下 Capture 按钮的视觉层级是否符合"低于保存、高于次要操作"。
- 体量：小
- 风险：低
- 推荐等级：A

### 待主 Agent 最终确认的问题
1. 当前代码的"列表 + 编辑表单"布局，是否就是产品想要的？还是必须改成"列表 + 只读详情 + 编辑切换"？
2. 截图中的UI到底是设计稿目标，还是另一个分支的已实现代码？
3. UI-005 在 backlog 里标的是"进行中"，但实际状态分组逻辑已完成——状态是否需要更新？
