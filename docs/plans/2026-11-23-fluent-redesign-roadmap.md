# Daily 统一推进路线图 —— Fluent Design 重构（2026-11-23）

> **状态（2026-12-12）：本文件仍不是当前队列权威（superseded）。**  
> 当前执行顺序以 [`2026-12-12-electron-shell-migration-roadmap.md`](2026-12-12-electron-shell-migration-roadmap.md) 为准。本文保留，不删除。  
> 原先挂在 11-29 队列后段的 Fluent/WinUI 九步**不再按原样执行**；§3 中的 Mica/Acrylic 与 WinUI 拆壳要求已改写为框架无关的视觉意图，收进新路线图。Direction C 原则、720/390/320、最小窗口 480×320 仍成立。  
> 历史状态（2026-11-29）：曾被 [`2026-11-29-ai-first-roadmap.md`](2026-11-29-ai-first-roadmap.md) 取代队列权威；设计依据是 [`2026-11-29-ai-intervention-direction.md`](2026-11-29-ai-intervention-direction.md)。  
> 产品行为与状态规则的权威仍是 `docs/PRODUCT_SPEC.md`、`docs/ACCEPTANCE.md`、`docs/IMPLEMENTATION_PLAN.md`；若本文与核心产品规则冲突，以核心产品规则为准。

## 0. 重排说明

2026-11-29 之前，本节以下正文把本文写成唯一方向权威，并要求从第 1 步做到第 9 步。该顺序已重排：先做与 UI 无关的介入地基和最小鬼影表面，再回到本文第 1 步。不要从本文另开一条并行队列。本文 §5 的验收原文仍是新队列步骤 7–15 的细节来源；新队列步骤 9（本文步骤 3）额外要求壳宿主承接已经落地的鬼影区域。

## 1. 使命（不变）

Windows 本地"执行连续性守门员"：清醒时写好路线；失焦/被打断时 Guide 只给一个可执行动作，捕获不打断执行。
当前工程阶段目标：把 UI 从 Direction C 单体实现迁移为**克制的 Fluent 风格壳与分层视图**，同时修复长期不满意的操作逻辑问题。

## 2. 状态快照（截至 2026-11-23）

| 项 | 状态 | 证据 |
|---|---|---|
| 第一性原理代码瘦身 | ✅ 已完成并提交 | commit `5e387ff`：删冗余 DTO/死方法、搜索局部渲染、模板折叠（App.xaml 749→470 行） |
| 回归基线 | ✅ 全绿 | `dotnet test ExecutionContinuity.slnx`：Domain 45 + Persistence 10 + App 105 = 160/160，零警告 |
| Fluent 9 步重构计划 | ✅ 双重高精度审查通过 | Momus 与独立 Oracle 均 APPROVED；R1/R2/R3 修正已并入本文件 §5 |
| 4 项方向决策 | ✅ 用户已确认 | 见 §3，不得重新讨论 |
| Fluent UI 原型验证 | ✅ 通过 | 材质分层（Mica 底 / 不透明卡片 / Acrylic 仅捕获抽屉）与 720/390/320 重排关系确认可行 |
| 本文件单独作为队列 | 已重排（2026-11-29） | 九步改由 `docs/plans/2026-11-29-ai-first-roadmap.md` 的步骤 7–15 执行；本文 §5 仍是这些步骤的验收原文 |

## 3. 已锁定的方向决策（改变需用户明确拍板）

1. **Fluent 正式取代 Direction C** 作为唯一视觉方向；Direction C 的低认知负担、内容优先、单一主操作、克制装饰原则保留并入 Fluent 实现。不得并行保留两套样式体系。
2. **Mica 仅用于窗口/壳底层；Acrylic 仅用于 Capture 等临时表面**；材质不可用时自动降级为不透明可读背景。禁止玻璃拟态卡片墙。
3. **`MainWindow` 单体拆分纳入范围，但必须增量进行**：先迁移契约测试，再拆壳/视图边界；每波保持全量测试可运行。
4. **720/390/320 是有效布局宽度**（desktop > 720、compact <= 720、sequential list/detail <= 390、最小支持 320），不为测试削弱用户窗口物理最小尺寸（保持 480×320 物理像素）。

## 4. 统一前进规则（所有提交方必须遵守）

**产品红线（不可触碰）**：`activeRouteId` 唯一真相；Guide 不出路线选择；Capture 不改执行状态；暂停必有完整返回锚点；归档可逆、删除需显式确认；本地离线可用。

**工程红线（第一性原理防臭抽象）**：
- 一个功能只允许一个实现入口（`ExecutionSession` 是唯一写门面）；严禁新增变体方法。
- 能用 A 解决的严禁拆成 ABCD；禁止为未发生的场景新增接口/工厂/适配层。
- 样式只允许一套语义 Token；禁止页面级 inline 样式继续堆积。
- 搜索/输入不得触发非目标面板的全量重建（已修复，回归即阻断）。

**波次纪律**：
- **开工顺序以 `docs/plans/2026-12-12-electron-shell-migration-roadmap.md` 为准。** 本文 Fluent/WinUI 九步不再按原样执行；下文 §5 仅作历史验收原文与视觉意图来源。
- 每步一个原子提交（提交信息见各任务）；回滚边界 = revert 最近一个原子提交。
- 测试变红或警告增加时，先修复再前进，不得把失败留到后续波次。
- 不改动任务范围外的脏工作区文件。

## 5. 任务队列（9 步，按序执行）

- [ ] 1. `WindowPresentation`, app startup/manifest and a new platform-material capability seam: establish exact effective-width constants (desktop > 720, compact <= 720, sequential list/detail <= 390, minimum supported layout = 320; replacing `CompactPlanningBreakpoint = 860` in `MainWindow.xaml.cs:19` and `ResponsivePlanningPresentation.cs:45`), define the explicit reachability and verification mechanism for 390/320 DIP without weakening the user-facing `MinPhysicalWidth = 480` (specifying a test-only effective-width injection seam and high-DPI verification runs at 125%/150%), detect Mica/Acrylic availability, and define opaque fallback behavior before visual migration - expect a tested platform decision with no change to the user-facing minimum window size.
  References: `src/ExecutionContinuity.App/WindowPresentation.cs`; `src/ExecutionContinuity.App/App.xaml.cs`; `src/ExecutionContinuity.App/app.manifest`; `src/ExecutionContinuity.App/MainWindow.xaml.cs`; `src/ExecutionContinuity.App/ResponsivePlanningPresentation.cs`; `tests/ExecutionContinuity.App.Tests/WindowPresentationTests.cs`; `tests/ExecutionContinuity.App.Tests/ExecutionSessionTests.cs`; confirmed decisions in §3; Microsoft Learn Mica, Acrylic and responsive breakpoint guidance.
  Acceptance: effective-width constants are distinct from physical minimum window dimensions and DPI scaling; desktop is strictly > 720 and compact is <= 720 across all presentation logic; 390 and 320 DIP layout states have an explicit test injection seam for automated verification while physical window minimums remain 480x320; legacy 860px breakpoint references in code and tests are formally updated; material capability failure selects opaque resources; startup remains valid on supported Windows versions; no domain/session API changes occur.
  QA: happy `dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore`; failure test forces unavailable material capability and verifies opaque fallback; script the existing release-window probe and record platform/version evidence in `.ui-review/`.
  Commit: `test(ui): establish material fallback and responsive width baseline`.
- [ ] 2. `App.xaml` and all affected UI contract tests: replace scattered Direction C literals with named Fluent-compatible resource tokens and semantic geometry contracts to establish Mica/content/Acrylic layering - expect one authoritative resource vocabulary with no duplicate page palettes, preserved focus/automation states, and tests that fail on forbidden full-surface translucency or competing primary actions.
  References: `src/ExecutionContinuity.App/App.xaml`; `src/ExecutionContinuity.App/MainWindow.xaml`; `tests/ExecutionContinuity.App.Tests/ControlGeometryContractTests.cs`; `tests/ExecutionContinuity.App.Tests/SegmentedControlContractTests.cs`; `tests/ExecutionContinuity.App.Tests/TaskFlowPresentationTests.cs`; `docs/DAILY_UI_UPDATE_NOTES.md` §十三; official Microsoft Mica/Acrylic guidance.
  Acceptance: named resources cover window backdrop, readable content layer, transient surface, text, muted text, accent, hairline, spacing and control geometry; Mica is applied only at shell/window level; Capture surface is the only persistent transient candidate; controls retain keyboard focus, tooltip and automation names; the migration enumerates and updates `ControlGeometryContractTests`, `SegmentedControlContractTests`, `PlanningNavigationTests`, `RouteDetailReadOnlyUiContractTests`, `NewRouteEditorEntryTests`, `Ui015DedupContractTests`, `Ui012NarrationTooltipContractTests`, `Ui014StatusLocalizationContractTests`, `TaskBoardPresentationTests`, `TaskFlowPresentationTests`, `ReviewTimelineTests`, and relevant `ExecutionSessionTests` (specifically the line 259 breakpoint assertion) without deleting their behavioral coverage.
  QA: happy `dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore`; failure contract run proves page-level Acrylic/background misuse and duplicate primary action are rejected; evidence in test output and changed contract tests.
  Commit: `refactor(ui): establish fluent resource and contract baseline`.
- [ ] 3. `MainWindow.xaml` and `MainWindow.xaml.cs`: split the monolithic visual tree into shell, mode switch, content host, bottom Capture command, and settings/overlay responsibilities without changing session command semantics - expect a maintainable shell boundary with existing flows still wired.
  References: `src/ExecutionContinuity.App/MainWindow.xaml`; `src/ExecutionContinuity.App/MainWindow.xaml.cs`; `src/ExecutionContinuity.App/ExecutionSession.cs`; `src/ExecutionContinuity.App/CapturePresentation.cs`; `tests/ExecutionContinuity.App.Tests/Ui015DedupContractTests.cs`.
  Acceptance: one stable Guide/Planning mode control remains in the shell; one Capture entry remains available in Guide, Planning, and no-active state; overlay preserves focus lock/context; every existing click handler reaches the same session operation; no domain/persistence API changes are introduced.
  QA: happy `dotnet test tests/ExecutionContinuity.App.Tests/ExecutionContinuity.App.Tests.csproj --no-restore`; failure fixture with `ExecutionContinuity.UiFixture.FailSave` proves Capture write failure leaves overlay/text/state unchanged; evidence in `.ui-review/` and test output.
  Commit: `refactor(ui): separate application shell responsibilities`.
- [ ] 4. `Guide` view resources and presentation wiring: implement the Fluent-compatible single-action Guide surface, no-active state, stuck/fallback branches, pause panel, and command hierarchy - expect the current action remains the strongest content and all state-isolation rules remain intact.
  References: `src/ExecutionContinuity.App/GuidePresentation.cs`; `src/ExecutionContinuity.App/MainWindow.xaml`; `src/ExecutionContinuity.App/MainWindow.xaml.cs`; `docs/PRODUCT_SPEC.md` §§2,4; named manual acceptance flows `Create and activate`, `Capture`, `Pause`, `Fallback`, `Blocked`, `Final completion`, `Guide route boundary`, `Pause and choose another route`, `Route-choice save failure`, `Guide focus layout`, `Step completion feedback`.
  Acceptance: normal Guide exposes exactly one executable action; fallback replaces normal action; no-fallback stuck state exposes only return/pause-later; final completion clears active route and shows no-active state; Guide never exposes route choices; one contextual primary command is visible and Capture remains secondary/global.
  QA: happy complete, fallback, final completion and no-active capture flows using isolated fixture; failure injected completion/pause writes show original action/state retained; run affected app/domain tests plus scripted layout evidence and explicitly labeled screenshots at 720/390/320. Preserve the confirmed pause hierarchy; do not introduce an unapproved A/B interaction redesign.
  Commit: `refactor(ui): rebuild fluent guide focus surface`.
- [ ] 5. `Planning` shell and destination views: replace the custom rail/compact row implementation with a Fluent-aligned shell while preserving Tasks, Routes, Inbox, Review, Archive and Settings boundaries - expect clear navigation at desktop and compact widths without changing route state.
  References: `src/ExecutionContinuity.App/MainWindow.xaml`; `src/ExecutionContinuity.App/MainWindow.xaml.cs`; `src/ExecutionContinuity.App/ResponsivePlanningPresentation.cs`; `tests/ExecutionContinuity.App.Tests/PlanningNavigationTests.cs`; `docs/UX_DESIGN.md` §§3,6; official NavigationView responsive guidance (https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview).
  Acceptance: desktop has clear labeled planning navigation (> 720 DIP); the plan defines and tests the exact effective-width breakpoint constants; <= 720 DIP uses compact but readable navigation; 390px and 320px use one compact navigation row or equivalent destination picker; exactly one destination is selected; switching destinations never changes active route, current step, lifecycle, snapshots or captures; Guide hides planning navigation; normal text and control contrast meets at least 4.5:1 where WCAG normal-text criteria apply.
  QA: happy navigate all destinations at 720/390/320 through the layout harness or reachable effective-width configuration and restore last destination; failure compare serialized execution state before/after repeated navigation and capture overlay attempts; evidence includes screenshots where interactive, automated state assertions, exact constants, and test output.
  Commit: `refactor(ui): align planning shell with fluent navigation`.
- [ ] 6. `Routes` and `Inbox` views: implement the Fluent list/detail/edit relationship and progressive disclosure without reverting to always-editable forms - expect desktop list/detail, narrow list-to-detail, explicit edit, protected anchors, and preserved capture records.
  References: `src/ExecutionContinuity.App/RouteListPresentation.cs`; `src/ExecutionContinuity.App/InboxPresentation.cs`; `src/ExecutionContinuity.App/ResponsivePlanningPresentation.cs`; route/inbox regions in `MainWindow.xaml`; `tests/ExecutionContinuity.App.Tests/RouteDetailReadOnlyTests.cs`; `tests/ExecutionContinuity.App.Tests/RouteDetailReadOnlyUiContractTests.cs`; `docs/PRODUCT_SPEC.md` §§3,4; named manual acceptance flows `UI-005 status route hierarchy`, `Paused route disclosure`, `Organized capture editing`, `Inbox list and detail`, `Planning search and filters`, `Planning retention`, `Failed writes`.
  Acceptance: Routes desktop keeps grouped list beside read-only detail; Edit is explicit; paused rows show retained action/time/progress and one read-only expansion; active route shows status not activation command; narrow widths provide explicit back and restore list selection/grouping/scroll; Inbox preserves raw record and organized version; archive/delete semantics remain unchanged.
  QA: happy route selection/edit/cancel/save, paused resume, Inbox organize/view-original and narrow back flows; failure protected snapshot deletion, archive restore failure, and organized-save failure preserve data/state; launch `ExecutionContinuity.UiFixture.FailSave` for write-failure evidence; retain affected test output, fixture restart evidence and screenshots.
  Commit: `refactor(ui): rebuild routes and inbox workspaces`.
- [ ] 7. `Settings`, `Archive`, `Capture` and localization surfaces: apply the same Fluent shell/material/resource rules and preserve live language switching, context restoration, reversible archive and global capture - expect no duplicate commands or untranslated user-authored content.
  References: Settings/Archive/Capture regions in `MainWindow.xaml`; localization in `UiText.cs` and `MainWindow.xaml.cs`; `src/ExecutionContinuity.App/CapturePresentation.cs`; `tests/ExecutionContinuity.App.Tests/Ui014StatusLocalizationContractTests.cs`; named manual acceptance flows `Capture shortcut and tray entry`, `Global capture from Guide`, `Global capture from Planning`, `Capture write failure`, `Archive route separation`, `Archive restore route`, `Settings language change`.
  Acceptance: settings remains application-level; language changes UI without restart and never rewrites user content; Archive separates route/inbox records and restore is reversible; Capture uses opaque readable input over a transient Acrylic-capable surface, traps focus, and returns exact context after cancel/save/failure.
  QA: happy language/settings/archive/capture flows with restart; failure fixture for capture and archive writes proves no success state or deletion; evidence in `.ui-review/` plus persistence/application test output.
  Commit: `refactor(ui): standardize fluent utility and overlay surfaces`.
- [ ] 8. `ResponsivePlanningPresentation`, `WindowPresentation`, app manifest and visual acceptance docs: implement and document explicit 720px, 390px and 320px relationships, DPI-safe sizing and accessibility requirements - expect reflowed narrow layouts rather than shrunken desktop composition.
  References: `src/ExecutionContinuity.App/ResponsivePlanningPresentation.cs`; `src/ExecutionContinuity.App/WindowPresentation.cs`; `src/ExecutionContinuity.App/app.manifest`; `tests/ExecutionContinuity.App.Tests/WindowPresentationTests.cs`; named manual acceptance flows `Responsive shell and narrow navigation`, `Planning navigation shell`, `DPI and display scaling`, `Direction C visual baseline` (to be renamed in Todo 9); official breakpoint/accessibility guidance (https://learn.microsoft.com/en-us/windows/apps/design/layout/screen-sizes-and-breakpoints-for-responsive-design).
  Acceptance: at 720px title, navigation, primary command, list/detail result remain readable; at 390px and 320px no horizontal clipping, list/detail becomes sequential, Capture is full width, and back restores context; 100/125/150% DPI remains crisp; all icon-only actions have tooltip and AutomationProperties.Name; text scaling and keyboard order remain usable; effective-width constants, material fallback keys, and contrast thresholds are machine-checkable.
  QA: build and run `tests/Verify-ReleaseWindow.ps1`; execute isolated fixture screenshots at all target widths and 100/125/150% where reachable; run Accessibility Insights/Narrator checklist as explicitly labeled manual evidence and record unavailable checks; evidence under `.ui-review/`.
  Commit: `test(ui): verify fluent responsive and accessibility contracts`.
- [ ] 9. Documentation and acceptance migration: update the superseded Direction C baseline and acceptance-to-test mapping to describe Fluent material placement, semantic tokens, exact effective-width constants, fallback behavior and rollback boundaries - expect future UI work to use one authoritative design/acceptance source.
  References: `docs/UX_DESIGN.md`; `docs/DAILY_UI_UPDATE_NOTES.md`; `docs/ACCEPTANCE.md`; `docs/MANUAL_ACCEPTANCE.md`; `docs/IMPLEMENTATION_PLAN.md`.
  Acceptance: docs explicitly state that Direction C is superseded by Fluent while its non-conflicting cognitive-load principles remain; Mica/Acrylic placement, opaque fallback, no glass/card-wall rule, Guide/Planning command hierarchy, exact 720/390/320 effective-width behavior, accessibility evidence, and unchanged domain/persistence decisions are documented; old rules are not left contradictory; each manual reference uses stable flow names rather than drifting line numbers.
  QA: run repository-wide search for obsolete visual instructions and duplicate breakpoint claims; inspect git diff and run documentation consistency checks alongside full tests.
  Commit: `docs(ui): document fluent design and responsive acceptance`.

## 6. 最终验证波（全部通过才算完成）

- [ ] F1. Plan compliance audit: verify every todo has paths, acceptance, happy/failure QA and commit instructions; verify no task changes product scope or domain semantics.
- [ ] F2. Code quality and regression review: run `dotnet test ExecutionContinuity.slnx --no-restore` and `dotnet build ExecutionContinuity.slnx --no-restore --verbosity minimal`; reject stale contract tests, duplicated shell entry points, or state mutation from presentation-only actions.
- [ ] F3. Real manual UI QA: run release-window probe and isolated fixture at 720px, 390px, 320px, 100/125/150% DPI; inspect Guide, Routes, Inbox, Capture, Settings and Archive; retain screenshots and failure evidence under `.ui-review/`.
- [ ] F4. Scope fidelity audit: confirm Mica/Acrylic are used only where planned, no card wall/browser shell/automatic route selection was added, and all product non-negotiables remain covered by tests/docs.

## 7. 多机器协作约定

- 任何机器/会话开工前先读 `docs/plans/2026-12-12-electron-shell-migration-roadmap.md`，只领取该队列中最早的未完成步骤。不要从本文第 1 步并行开工；本文九步已不再是待执行队列。
- 对方向本身的新想法不得直接实施：记录到 `docs/UI_FIX_BACKLOG.md` 或介入方向文档的开放问题，由用户拍板后修订 `docs/plans/2026-12-12-electron-shell-migration-roadmap.md`。
