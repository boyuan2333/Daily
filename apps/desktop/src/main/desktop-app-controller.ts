import {
  CaptureContextLock,
  createRoute,
  createStep,
  ExecutionSession,
  guidePresentationFrom,
  InboxFilter,
  InboxPresentation,
  newId,
  PendingSuggestionGhostPresentation,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  PlanningDestination,
  RouteLifecycle,
  RouteListPresentation,
  type Id,
  type StateStore,
  type Step,
} from "@daily/core";
import type {
  CaptureDto,
  CreateRouteInput,
  DesktopSnapshot,
  RouteDetailDto,
  RouteListItemDto,
  RouteSectionDto,
  SaveRouteInput,
  ShellMode,
  StepDraftInput,
} from "./desktop-snapshot.js";
import { toGhostSurfaceDto } from "./desktop-snapshot.js";

/**
 * Desktop shell orchestration for roadmap step 5 (planning ghosts on step-4 shell).
 * All durable writes go through ExecutionSession — never through a store handle.
 */
export class DesktopAppController {
  readonly session: ExecutionSession;
  private mode: ShellMode = "guide";
  private planningDestination: PlanningDestination = PlanningDestination.Routes;
  private selectedRouteId: Id | null = null;
  private selectedCaptureId: Id | null = null;
  private editing = false;
  private inboxFilter: InboxFilter = InboxFilter.All;
  private statusMessage: string | null = null;
  private statusIsError = false;
  private readonly captureLock = new CaptureContextLock();

  constructor(store: StateStore) {
    this.session = new ExecutionSession(store);
  }

  /** UI surfaces receive only this controller — never the underlying StateStore. */
  get sessionFacade(): ExecutionSession {
    return this.session;
  }

  async load(): Promise<DesktopSnapshot> {
    await this.session.load();
    this.ensureSelection();
    return this.snapshot();
  }

  snapshot(): DesktopSnapshot {
    const state = this.session.state;
    const guide = guidePresentationFrom(state);
    return {
      shell: "electron-guide-planning",
      step: 5,
      mode: this.mode,
      statusMessage: this.statusMessage,
      statusIsError: this.statusIsError,
      captureOpen: this.captureLock.isOpen,
      aiInterventionEnabled: state.aiInterventionEnabled,
      guide,
      planning: {
        destination: this.planningDestination,
        selectedRouteId: this.selectedRouteId,
        selectedCaptureId: this.selectedCaptureId,
        editing: this.editing,
        routeSections: this.buildRouteSections(),
        routeDetail: this.buildRouteDetail(),
        inboxFilter: this.inboxFilter,
        inbox: this.buildInbox(),
      },
      execution: {
        activeRouteId: state.execution.activeRouteId,
        currentStepId: state.execution.currentStepId,
        mode: state.execution.mode,
      },
    };
  }

  setMode(mode: ShellMode): DesktopSnapshot {
    if (this.captureLock.isOpen) {
      return this.fail("捕捉打开时不能切换模式。");
    }
    this.mode = mode;
    if (mode === "planning") {
      this.ensureSelection();
    }
    return this.ok();
  }

  setPlanningDestination(destination: PlanningDestination): DesktopSnapshot {
    if (destination !== PlanningDestination.Routes && destination !== PlanningDestination.Inbox) {
      return this.fail("本步只接线路线与收件箱。");
    }
    this.planningDestination = destination;
    this.editing = false;
    this.ensureSelection();
    return this.ok();
  }

  setInboxFilter(filter: InboxFilter): DesktopSnapshot {
    this.inboxFilter = filter;
    this.ensureSelection();
    return this.ok();
  }

  selectRoute(routeId: Id): DesktopSnapshot {
    const exists = this.session.state.routes.some(
      (route) => route.id === routeId && route.lifecycle !== RouteLifecycle.Archived,
    );
    if (!exists) {
      return this.fail("路线不存在。");
    }
    this.selectedRouteId = routeId;
    this.editing = false;
    this.planningDestination = PlanningDestination.Routes;
    return this.ok();
  }

  selectCapture(captureId: Id): DesktopSnapshot {
    const exists = this.session.state.captures.some(
      (capture) => capture.id === captureId && !capture.isArchived,
    );
    if (!exists) {
      return this.fail("收件箱条目不存在。");
    }
    this.selectedCaptureId = captureId;
    this.planningDestination = PlanningDestination.Inbox;
    return this.ok();
  }

  async completeCurrentStep(now: Date = new Date()): Promise<DesktopSnapshot> {
    return this.runSession(() => this.session.completeCurrentStep(now), "已完成当前步骤。");
  }

  async pause(note: string | null = null, now: Date = new Date()): Promise<DesktopSnapshot> {
    return this.runSession(() => this.session.pause(note, now), "已暂停；返回锚点已保存。");
  }

  async startFallback(): Promise<DesktopSnapshot> {
    return this.runSession(() => this.session.startFallback(), "已进入预设备选动作。");
  }

  async completeFallback(): Promise<DesktopSnapshot> {
    return this.runSession(() => this.session.completeFallback(), "已回到原当前步骤。");
  }

  async returnFromBlocked(): Promise<DesktopSnapshot> {
    return this.runSession(() => this.session.returnFromBlocked(), "已从卡住状态返回。");
  }

  openCapture(): DesktopSnapshot {
    if (this.captureLock.isOpen) {
      return this.fail("捕捉已打开。");
    }
    const state = this.session.state;
    const guide = guidePresentationFrom(state);
    this.captureLock.open({
      planningMode: this.mode === "planning",
      settingsOpen: false,
      planningDestination: this.planningDestination,
      enteringBlock: false,
      activeRouteId: state.execution.activeRouteId,
      currentStepId: state.execution.currentStepId,
      executionMode: state.execution.mode,
      currentAction: guide.action,
      mainScrollOffset: 0,
      routeEditorScrollOffset: 0,
    });
    return this.ok();
  }

  cancelCapture(): DesktopSnapshot {
    if (!this.captureLock.isOpen) {
      return this.fail("捕捉未打开。");
    }
    const origin = this.captureLock.cancel();
    this.mode = origin.planningMode ? "planning" : "guide";
    this.planningDestination = origin.planningDestination;
    return this.ok("已取消捕捉。");
  }

  async submitCapture(rawText: string, now: Date = new Date()): Promise<DesktopSnapshot> {
    if (!this.captureLock.isOpen) {
      return this.fail("捕捉未打开。");
    }
    const trimmed = rawText.trim();
    if (!trimmed) {
      return this.fail("捕捉内容不能为空。");
    }
    const before = this.session.state.execution;
    try {
      await this.session.capture(trimmed, now);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    const after = this.session.state.execution;
    if (
      before.activeRouteId !== after.activeRouteId ||
      before.currentStepId !== after.currentStepId ||
      before.mode !== after.mode
    ) {
      return this.fail("捕捉不应改变执行状态。");
    }
    const origin = this.captureLock.completeSave();
    this.mode = origin.planningMode ? "planning" : "guide";
    this.planningDestination = origin.planningDestination;
    this.ensureSelection();
    return this.ok("已捕捉到收件箱。");
  }

  async activateSelectedRoute(note: string | null = null, now: Date = new Date()): Promise<DesktopSnapshot> {
    if (this.selectedRouteId == null) {
      return this.fail("未选择路线。");
    }
    const routeId = this.selectedRouteId;
    const snap = await this.runSession(
      () => this.session.activateRoute(routeId, note, now),
      "已激活路线。",
    );
    if (!snap.statusIsError) {
      this.mode = "guide";
      this.editing = false;
    }
    return this.snapshot();
  }

  beginEditRoute(): DesktopSnapshot {
    if (this.selectedRouteId == null) {
      return this.fail("未选择路线。");
    }
    this.editing = true;
    this.mode = "planning";
    this.planningDestination = PlanningDestination.Routes;
    return this.ok();
  }

  cancelEditRoute(): DesktopSnapshot {
    this.editing = false;
    return this.ok("已取消编辑。");
  }

  async saveRoute(
    input: SaveRouteInput,
    now: Date = new Date(),
    options: { keepEditing?: boolean } = {},
  ): Promise<DesktopSnapshot> {
    const beforeActive = this.session.state.execution.activeRouteId;
    const beforeStep = this.session.state.execution.currentStepId;
    const steps = this.toSteps(input.steps);
    try {
      await this.session.updateRoute(input.routeId, input.title, steps, null, now);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    const after = this.session.state.execution;
    if (beforeActive !== after.activeRouteId || beforeStep !== after.currentStepId) {
      return this.fail("保存路线不应改变活动路线或当前步骤。");
    }
    this.selectedRouteId = input.routeId;
    this.editing = options.keepEditing ?? false;
    return this.ok(options.keepEditing ? "步骤已更新。" : "路线已保存。");
  }

  /**
   * Split one unfinished step into two consecutive unfinished steps (same content fields for the tail).
   * Preserves ids of all other steps so activeRouteId / currentStepId stay valid.
   */
  async splitStep(routeId: Id, stepId: Id, now: Date = new Date()): Promise<DesktopSnapshot> {
    const route = this.session.state.routes.find((item) => item.id === routeId);
    if (!route) {
      return this.fail("路线不存在。");
    }
    const index = route.steps.findIndex((step) => step.id === stepId);
    if (index < 0) {
      return this.fail("步骤不存在。");
    }
    const target = route.steps[index]!;
    if (target.isCompleted) {
      return this.fail("不能拆分已完成步骤。");
    }
    const inserted = createStep(
      `${target.action}（拆分）`,
      target.completionStandard,
      target.doNotDo,
      target.fallbackAction,
    );
    const nextSteps = [
      ...route.steps.slice(0, index + 1),
      inserted,
      ...route.steps.slice(index + 1),
    ];
    return this.saveRoute(
      {
        routeId,
        title: route.title,
        steps: nextSteps.map((step) => ({
          id: step.id,
          action: step.action,
          completionStandard: step.completionStandard,
          doNotDo: step.doNotDo,
          fallbackAction: step.fallbackAction,
          isCompleted: step.isCompleted,
        })),
      },
      now,
      { keepEditing: this.editing },
    );
  }

  /** Reorder by moving a step up or down; keeps all step ids. */
  async moveStep(
    routeId: Id,
    stepId: Id,
    direction: "up" | "down",
    now: Date = new Date(),
  ): Promise<DesktopSnapshot> {
    const route = this.session.state.routes.find((item) => item.id === routeId);
    if (!route) {
      return this.fail("路线不存在。");
    }
    const index = route.steps.findIndex((step) => step.id === stepId);
    if (index < 0) {
      return this.fail("步骤不存在。");
    }
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (swapWith < 0 || swapWith >= route.steps.length) {
      return this.fail("无法再移动。");
    }
    const ordered = [...route.steps];
    const tmp = ordered[index]!;
    ordered[index] = ordered[swapWith]!;
    ordered[swapWith] = tmp;
    return this.saveRoute(
      {
        routeId,
        title: route.title,
        steps: ordered.map((step) => ({
          id: step.id,
          action: step.action,
          completionStandard: step.completionStandard,
          doNotDo: step.doNotDo,
          fallbackAction: step.fallbackAction,
          isCompleted: step.isCompleted,
        })),
      },
      now,
      { keepEditing: this.editing },
    );
  }

  async createRoute(input: CreateRouteInput): Promise<DesktopSnapshot> {
    const steps = this.toSteps(input.steps);
    const route = createRoute(input.title, steps);
    try {
      await this.session.addRoute(route);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    this.selectedRouteId = route.id;
    this.mode = "planning";
    this.planningDestination = PlanningDestination.Routes;
    this.editing = false;
    return this.ok("已创建草稿路线。");
  }

  /** Seed a deterministic demo route for Linux screenshots / acceptance. */
  async seedDemo(now: Date = new Date("2026-12-14T08:00:00.000Z")): Promise<DesktopSnapshot> {
    if (this.session.state.routes.length > 0) {
      this.ensureSelection();
      const active = this.session.state.execution.activeRouteId;
      if (active == null) {
        const first = this.session.state.routes.find((r) => r.lifecycle !== RouteLifecycle.Archived);
        if (first) {
          await this.session.activateRoute(first.id, null, now);
        }
      }
      this.mode = "guide";
      return this.ok("已有数据，跳过演示种子。");
    }

    const route = createRoute(
      "晨间接续演示",
      createStep("打开笔记应用", "笔记窗口可见", "不要打开聊天"),
      createStep("写下今日第一句", "有一行字落在页面上", "不要改写整份计划"),
      createStep("执行第一个具体动作", "已开始动手", "不要切换到别的路线"),
    );
    await this.session.addRoute(route);
    await this.session.activateRoute(route.id, null, now);
    this.selectedRouteId = route.id;
    this.mode = "guide";
    this.editing = false;
    return this.ok("已写入演示路线。");
  }

  /**
   * Seed demo route + injected pending suggestions (stub data, no cloud AI).
   * Enables AI so planning ghosts are visible for step-5 screenshots.
   */
  async seedGhostDemo(now: Date = new Date("2026-12-16T08:00:00.000Z")): Promise<DesktopSnapshot> {
    await this.seedDemo(now);
    const state = this.session.state;
    const routeId = state.execution.activeRouteId ?? this.selectedRouteId;
    if (routeId == null) {
      return this.fail("没有可注入建议的路线。");
    }
    const route = state.route(routeId);
    const anchor = route.steps.find((step) => !step.isCompleted) ?? route.steps[0];
    if (!anchor) {
      return this.fail("路线没有步骤。");
    }

    const hasPending = state.pendingSuggestions.some(
      (item) =>
        item.routeId === routeId && item.status === PendingSuggestionStatus.Pending,
    );
    if (!hasPending) {
      const microPayload = JSON.stringify({
        candidates: [
          {
            actionText: "先打开笔记窗口",
            completionStandard: "窗口已在前台",
            doNotDo: "不要刷消息",
            isFiveMinuteStarter: true,
          },
          {
            actionText: "写下标题一行",
            completionStandard: "标题已落笔",
            doNotDo: "不要扩成大纲",
            isFiveMinuteStarter: false,
          },
        ],
      });
      await this.session.createPendingSuggestion(
        routeId,
        anchor.id,
        PendingSuggestionKind.MicroSplit,
        microPayload,
        now,
      );
      await this.session.createPendingSuggestion(
        routeId,
        anchor.id,
        PendingSuggestionKind.Unblock,
        JSON.stringify({
          scaffoldKind: "Draft",
          title: "说清卡住点",
          body: "用一句话写下现在堵住的地方",
        }),
        new Date(now.getTime() + 1000),
      );
    }

    await this.session.setAiInterventionEnabled(true);
    this.selectedRouteId = routeId;
    this.mode = "planning";
    this.planningDestination = PlanningDestination.Routes;
    this.editing = false;
    return this.ok("已写入演示路线与待采纳建议。");
  }

  async setAiInterventionEnabled(enabled: boolean): Promise<DesktopSnapshot> {
    return this.runSession(
      () => this.session.setAiInterventionEnabled(enabled),
      enabled ? "已开启 AI 场务。" : "已关闭 AI 场务。",
    );
  }

  async adoptPendingSuggestion(suggestionId: Id): Promise<DesktopSnapshot> {
    const state = this.session.state;
    const suggestion = state.pendingSuggestions.find((item) => item.id === suggestionId);
    if (!suggestion || suggestion.status !== PendingSuggestionStatus.Pending) {
      return this.fail("该建议已不可用。");
    }
    if (suggestion.kind !== PendingSuggestionKind.MicroSplit) {
      return this.fail("只有拆分建议可以采纳。");
    }

    const beforeActive = state.execution.activeRouteId;
    const beforeStep = state.execution.currentStepId;
    let steps: Step[];
    try {
      steps = PendingSuggestionGhostPresentation.stepsToAdopt(suggestion);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }

    try {
      await this.session.adoptMicroSplitSuggestion(suggestionId, steps);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }

    const after = this.session.state.execution;
    if (beforeActive !== after.activeRouteId || beforeStep !== after.currentStepId) {
      return this.fail("采纳不应改变活动路线或当前步骤。");
    }
    this.ensureSelection();
    return this.ok("已采纳拆分建议。");
  }

  async strikePendingSuggestion(suggestionId: Id): Promise<DesktopSnapshot> {
    const before = this.session.state.execution;
    try {
      await this.session.strikePendingSuggestion(suggestionId);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    const after = this.session.state.execution;
    if (
      before.activeRouteId !== after.activeRouteId ||
      before.currentStepId !== after.currentStepId ||
      before.mode !== after.mode
    ) {
      return this.fail("划掉不应改变执行状态。");
    }
    this.ensureSelection();
    return this.ok("已划掉建议。");
  }

  clearStatus(): DesktopSnapshot {
    this.statusMessage = null;
    this.statusIsError = false;
    return this.snapshot();
  }

  private async runSession(
    action: () => Promise<void>,
    successMessage: string,
  ): Promise<DesktopSnapshot> {
    try {
      await action();
      this.ensureSelection();
      return this.ok(successMessage);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
  }

  private toSteps(drafts: readonly StepDraftInput[]): Step[] {
    if (drafts.length === 0) {
      throw new Error("A route update requires a title and distinct ordered steps.");
    }
    return drafts.map((draft, index) => ({
      id: draft.id ?? newId(),
      position: index,
      action: draft.action.trim(),
      completionStandard: draft.completionStandard.trim(),
      doNotDo: draft.doNotDo.trim(),
      fallbackAction: draft.fallbackAction?.trim() ? draft.fallbackAction.trim() : null,
      isCompleted: draft.isCompleted ?? false,
      plannedDate: null,
      plannedTime: null,
    }));
  }

  private ensureSelection(): void {
    const state = this.session.state;
    const liveRoutes = state.routes.filter((route) => route.lifecycle !== RouteLifecycle.Archived);
    if (
      this.selectedRouteId == null ||
      liveRoutes.every((route) => route.id !== this.selectedRouteId)
    ) {
      this.selectedRouteId =
        state.execution.activeRouteId ??
        liveRoutes[0]?.id ??
        null;
    }

    const inbox = InboxPresentation.filter(state.captures, this.inboxFilter, null);
    if (
      this.selectedCaptureId == null ||
      inbox.every((capture) => capture.id !== this.selectedCaptureId)
    ) {
      this.selectedCaptureId = inbox[0]?.id ?? null;
    }
  }

  private buildRouteSections(): RouteSectionDto[] {
    const state = this.session.state;
    return RouteListPresentation.groupByStatus(state).map((section) => ({
      title: section.title,
      items: section.routes.map((route) => this.toRouteListItem(route.id)),
    }));
  }

  private toRouteListItem(routeId: Id): RouteListItemDto {
    const state = this.session.state;
    const route = state.route(routeId);
    const item = RouteListPresentation.describe(state, route);
    return {
      id: route.id,
      title: route.title,
      lifecycle: route.lifecycle,
      nextAction: item.nextAction,
      progressText: item.progressText,
      isPaused: item.isPaused,
      isActive: state.execution.activeRouteId === route.id,
      pauseNote: item.pauseNote,
    };
  }

  private buildRouteDetail(): RouteDetailDto | null {
    if (this.selectedRouteId == null) {
      return null;
    }
    const state = this.session.state;
    const route = state.routes.find((item) => item.id === this.selectedRouteId);
    if (!route || route.lifecycle === RouteLifecycle.Archived) {
      return null;
    }
    const ghost = toGhostSurfaceDto(
      PendingSuggestionGhostPresentation.forRoute(state, route.id),
    );
    return {
      id: route.id,
      title: route.title,
      lifecycle: route.lifecycle,
      steps: route.steps
        .slice()
        .sort((a, b) => a.position - b.position)
        .map((step) => ({
          id: step.id,
          position: step.position,
          action: step.action,
          completionStandard: step.completionStandard,
          doNotDo: step.doNotDo,
          fallbackAction: step.fallbackAction,
          isCompleted: step.isCompleted,
        })),
      currentStepId:
        state.execution.activeRouteId === route.id ? state.execution.currentStepId : null,
      canActivate: route.lifecycle !== RouteLifecycle.Completed,
      canEdit: true,
      ghost,
    };
  }

  private buildInbox(): CaptureDto[] {
    const state = this.session.state;
    return InboxPresentation.filter(state.captures, this.inboxFilter, null).map((capture) => ({
      id: capture.id,
      rawText: capture.rawText,
      organizedText: capture.organizedText,
      displayText: InboxPresentation.displayText(capture),
      capturedAt: capture.capturedAt.toISOString(),
      isArchived: capture.isArchived,
    }));
  }

  private ok(message: string | null = null): DesktopSnapshot {
    this.statusMessage = message;
    this.statusIsError = false;
    return this.snapshot();
  }

  private fail(message: string): DesktopSnapshot {
    this.statusMessage = message;
    this.statusIsError = true;
    return this.snapshot();
  }
}
