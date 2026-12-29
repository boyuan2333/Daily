import {
  assembleIntervention,
  CaptureContextLock,
  createRoute,
  createStep,
  ExecutionSession,
  guidePresentationFrom,
  InboxFilter,
  InboxPresentation,
  InterventionActionKind,
  InterventionWindow,
  newId,
  PendingSuggestionGhostPresentation,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  PlanningDestination,
  RouteLifecycle,
  RouteListPresentation,
  validateInterventionResponse,
  type Id,
  type StateStore,
  type Step,
} from "@daily/core";
import {
  defaultAiProviderConfig,
  parseAiEndpoint,
  parseAiModel,
  type AiProviderConfig,
} from "./ai-provider-config.js";
import { createAssistantHost, type AssistantHost } from "./assistant-host.js";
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
import { OffDeviceFieldNames } from "./intervention-prompt.js";
import {
  createOpenAiCompatibleProvider,
  DefaultInterventionFetchTimeoutMs,
  type AsyncInterventionProvider,
} from "./openai-compatible-provider.js";
import { createMemorySecretStore, type SecretStore } from "./secret-store.js";

export interface DesktopAppControllerOptions {
  readonly secrets?: SecretStore;
  readonly provider?: AsyncInterventionProvider;
  readonly config?: AiProviderConfig;
  readonly persistConfig?: (config: AiProviderConfig) => Promise<void>;
  /** Cloud fetch timeout (ms). Default 15s; tests may inject a short budget. */
  readonly interventionTimeoutMs?: number;
  /** Push updated snapshots when a background suggestion arrives. */
  readonly onSnapshot?: (snapshot: DesktopSnapshot) => void;
}

/**
 * Desktop shell orchestration for roadmap step 6 (real provider + key storage).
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
  private aiSettingsOpen = false;
  private apiKeyConfigured = false;
  private aiKeyStorageAvailable = true;
  private aiConfig: AiProviderConfig;
  private readonly captureLock = new CaptureContextLock();
  private readonly secrets: SecretStore;
  private readonly provider: AsyncInterventionProvider;
  private readonly persistConfig: ((config: AiProviderConfig) => Promise<void>) | null;
  private readonly interventionTimeoutMs: number;
  private snapshotListener: ((snapshot: DesktopSnapshot) => void) | null;
  /** One in-flight cloud call per route+step; sync register before any await. */
  private readonly inFlightByStep = new Map<string, Promise<void>>();

  constructor(store: StateStore, options: DesktopAppControllerOptions = {}) {
    this.session = new ExecutionSession(store);
    this.secrets = options.secrets ?? createMemorySecretStore();
    this.aiConfig = options.config ?? defaultAiProviderConfig();
    this.persistConfig = options.persistConfig ?? null;
    this.interventionTimeoutMs =
      options.interventionTimeoutMs ?? DefaultInterventionFetchTimeoutMs;
    this.snapshotListener = options.onSnapshot ?? null;
    this.provider =
      options.provider ??
      createOpenAiCompatibleProvider({
        getEndpoint: () => this.aiConfig.endpoint,
        getModel: () => this.aiConfig.model,
        getApiKey: () => this.secrets.readApiKey(),
        timeoutMs: this.interventionTimeoutMs,
      });
  }

  setSnapshotListener(listener: ((snapshot: DesktopSnapshot) => void) | null): void {
    this.snapshotListener = listener;
  }

  /** Narrow surface for the local assistant API: read current step, add a pending suggestion. */
  assistantHost(): AssistantHost {
    return createAssistantHost(this.session, () => this.snapshotListener?.(this.snapshot()));
  }

  /** Test/helper: wait for every scheduled intervention to settle. */
  async flushPendingInterventions(): Promise<void> {
    while (this.inFlightByStep.size > 0) {
      await Promise.all([...this.inFlightByStep.values()]);
    }
  }

  /** UI surfaces receive only this controller — never the underlying StateStore. */
  get sessionFacade(): ExecutionSession {
    return this.session;
  }

  async load(): Promise<DesktopSnapshot> {
    await this.session.load();
    await this.refreshKeyPresence();
    this.ensureSelection();
    await this.noteGuideStepShown();
    return this.snapshot();
  }

  snapshot(): DesktopSnapshot {
    const state = this.session.state;
    const guide = guidePresentationFrom(state);
    return {
      shell: "electron-guide-planning",
      step: 7,
      mode: this.mode,
      statusMessage: this.statusMessage,
      statusIsError: this.statusIsError,
      captureOpen: this.captureLock.isOpen,
      aiInterventionEnabled: state.aiInterventionEnabled,
      apiKeyConfigured: this.apiKeyConfigured,
      aiKeyStorageAvailable: this.aiKeyStorageAvailable,
      aiEndpoint: this.aiConfig.endpoint,
      aiModel: this.aiConfig.model,
      aiSettingsOpen: this.aiSettingsOpen,
      aiOffDeviceFields: OffDeviceFieldNames,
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
    } else {
      void this.noteGuideStepShown();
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
    const snap = await this.runSession(() => this.session.completeCurrentStep(now), "已完成当前步骤。");
    if (!snap.statusIsError) {
      // Assemble/schedule before GuideStepShown on the new step so Closure is not
      // swallowed by StableProgress on an already-"started" next step.
      this.scheduleIntervention(now);
      await this.noteGuideStepShown(now);
      return this.snapshot();
    }
    return snap;
  }

  async pause(note: string | null = null, now: Date = new Date()): Promise<DesktopSnapshot> {
    const snap = await this.runSession(() => this.session.pause(note, now), "已暂停；返回锚点已保存。");
    if (!snap.statusIsError) {
      this.scheduleIntervention(now);
      return this.snapshot();
    }
    return snap;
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
      await this.noteGuideStepShown();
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
    const saved = this.ok(options.keepEditing ? "步骤已更新。" : "路线已保存。");
    if (!saved.statusIsError) {
      this.scheduleIntervention(now);
    }
    return this.snapshot();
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

  /** Move a step to an absolute index; keeps ids and execution anchors. */
  async reorderStep(
    routeId: Id,
    stepId: Id,
    toIndex: number,
    now: Date = new Date(),
  ): Promise<DesktopSnapshot> {
    const route = this.session.state.routes.find((item) => item.id === routeId);
    if (!route) {
      return this.fail("路线不存在。");
    }
    const fromIndex = route.steps.findIndex((step) => step.id === stepId);
    if (fromIndex < 0) {
      return this.fail("步骤不存在。");
    }
    if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= route.steps.length) {
      return this.fail("无法再移动。");
    }
    if (fromIndex === toIndex) {
      return this.ok();
    }
    const ordered = [...route.steps];
    const [moved] = ordered.splice(fromIndex, 1);
    ordered.splice(toIndex, 0, moved!);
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
      await this.noteGuideStepShown(now);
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
    await this.noteGuideStepShown(now);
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
    if (!(await this.secrets.hasApiKey()) && (await this.secrets.isAvailable())) {
      await this.secrets.saveApiKey("injected-demo-not-a-real-key");
      await this.refreshKeyPresence();
    }
    this.selectedRouteId = routeId;
    this.mode = "planning";
    this.planningDestination = PlanningDestination.Routes;
    this.editing = false;
    return this.ok("已写入演示路线与待采纳建议。");
  }

  async setAiInterventionEnabled(enabled: boolean): Promise<DesktopSnapshot> {
    const snap = await this.runSession(
      () => this.session.setAiInterventionEnabled(enabled),
      enabled ? "已开启 AI 建议。" : "已关闭 AI 建议。",
    );
    if (!snap.statusIsError && enabled) {
      this.scheduleIntervention();
      return this.snapshot();
    }
    return snap;
  }

  openAiSettings(): DesktopSnapshot {
    this.aiSettingsOpen = true;
    this.mode = "planning";
    return this.ok();
  }

  closeAiSettings(): DesktopSnapshot {
    this.aiSettingsOpen = false;
    return this.ok();
  }

  async saveApiKey(plain: string): Promise<DesktopSnapshot> {
    try {
      await this.secrets.saveApiKey(plain);
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    await this.refreshKeyPresence();
    const snap = this.ok("已保存密钥。");
    if (this.session.state.aiInterventionEnabled) {
      this.scheduleIntervention();
      return this.snapshot();
    }
    return snap;
  }

  async clearApiKey(): Promise<DesktopSnapshot> {
    try {
      await this.secrets.clearApiKey();
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    await this.refreshKeyPresence();
    return this.ok("已清除密钥。");
  }

  async saveAiProviderConfig(endpoint: string, model: string): Promise<DesktopSnapshot> {
    const parsedEndpoint = parseAiEndpoint(endpoint);
    const parsedModel = parseAiModel(model);
    if (parsedEndpoint == null || parsedModel == null) {
      return this.fail("服务地址或模型名称无效，未保存。");
    }
    const next = { endpoint: parsedEndpoint, model: parsedModel };
    try {
      if (this.persistConfig) {
        await this.persistConfig(next);
      }
    } catch (error) {
      return this.fail(error instanceof Error ? error.message : String(error));
    }
    this.aiConfig = next;
    return this.ok("已保存服务地址与模型。");
  }

  /**
   * Schedules a non-blocking field-ops call and returns the current snapshot.
   * Zero outbound when AI is off, key is missing, the window is silent,
   * a pending/struck suggestion already exists for this step, or a call is in flight.
   */
  async preparePlanningSuggestions(now: Date = new Date()): Promise<DesktopSnapshot> {
    this.scheduleIntervention(now);
    return this.snapshot();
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
    // Ghost visibility follows AI toggle only — existing pending suggestions stay
    // visible without an API key. Outbound cloud calls still require a key.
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

  private async refreshKeyPresence(): Promise<void> {
    this.aiKeyStorageAvailable = await this.secrets.isAvailable();
    this.apiKeyConfigured = this.aiKeyStorageAvailable && (await this.secrets.hasApiKey());
  }

  private async noteGuideStepShown(now: Date = new Date()): Promise<void> {
    if (this.mode !== "guide") {
      return;
    }
    const { activeRouteId, currentStepId } = this.session.state.execution;
    if (activeRouteId == null || currentStepId == null) {
      return;
    }
    try {
      await this.session.recordGuideStepShown(activeRouteId, currentStepId, now);
    } catch {
      // Never block guide on telemetry write failure.
    }
  }

  /** Fire-and-forget: never block UI; push snapshot if a suggestion lands. */
  private scheduleIntervention(now: Date = new Date()): void {
    void this.requestIntervention(now)
      .then(() => {
        this.snapshotListener?.(this.snapshot());
      })
      .catch(() => {
        // Provider / timeout failures stay silent and never alter execution.
      });
  }

  private stepFlightKey(routeId: Id | null, stepId: Id | null): string {
    return `${routeId ?? "none"}:${stepId ?? "none"}`;
  }

  private suggestionTargetsStep(
    item: { routeId: Id; stepId: Id | null },
    routeId: Id | null,
    stepId: Id | null,
  ): boolean {
    return item.routeId === routeId && item.stepId === stepId;
  }

  private async requestIntervention(now: Date): Promise<void> {
    const state = this.session.state;
    if (!state.aiInterventionEnabled) {
      return;
    }
    // Assemble before any await so concurrent GuideStepShown cannot flip Closure→Silent.
    const assembled = assembleIntervention(state, now);
    if (assembled.window === InterventionWindow.Silent || assembled.request == null) {
      return;
    }

    // Struck / pending checks are sync so we can register the in-flight gate before yielding.
    const wasStruck = state.pendingSuggestions.some(
      (item) =>
        item.status === PendingSuggestionStatus.Struck &&
        this.suggestionTargetsStep(item, assembled.routeId, assembled.stepId),
    );
    if (wasStruck && assembled.window !== InterventionWindow.Closure) {
      return;
    }

    const alreadyPending = state.pendingSuggestions.some(
      (item) =>
        item.status === PendingSuggestionStatus.Pending &&
        this.suggestionTargetsStep(item, assembled.routeId, assembled.stepId),
    );
    if (alreadyPending && assembled.window !== InterventionWindow.Closure) {
      return;
    }

    const flightKey = this.stepFlightKey(assembled.routeId, assembled.stepId);
    const existingFlight = this.inFlightByStep.get(flightKey);
    if (existingFlight) {
      await existingFlight;
      return;
    }

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    // Register synchronously before any await so flush/concurrent callers see this flight.
    this.inFlightByStep.set(flightKey, gate);

    const before = state.execution;
    try {
      await this.refreshKeyPresence();
      if (!this.apiKeyConfigured) {
        return;
      }

      let validated;
      try {
        const raw = await this.provider.suggest(assembled.request);
        validated = validateInterventionResponse(assembled.window, raw);
      } catch {
        return;
      }

      // Re-check after the async provider returns — another caller may have written or struck.
      const latest = this.session.state;
      if (assembled.window !== InterventionWindow.Closure) {
        const pendingOrStruck = latest.pendingSuggestions.some(
          (item) =>
            this.suggestionTargetsStep(item, assembled.routeId, assembled.stepId) &&
            (item.status === PendingSuggestionStatus.Pending ||
              item.status === PendingSuggestionStatus.Struck),
        );
        if (pendingOrStruck) {
          return;
        }
      }

      try {
        if (
          validated.action === InterventionActionKind.MicroSplit &&
          validated.microSplit &&
          assembled.routeId
        ) {
          await this.session.createPendingSuggestion(
            assembled.routeId,
            assembled.stepId,
            PendingSuggestionKind.MicroSplit,
            JSON.stringify(validated.microSplit),
            now,
          );
        } else if (
          validated.action === InterventionActionKind.Unblock &&
          validated.unblock &&
          assembled.routeId
        ) {
          await this.session.createPendingSuggestion(
            assembled.routeId,
            assembled.stepId,
            PendingSuggestionKind.Unblock,
            JSON.stringify(validated.unblock),
            now,
          );
        } else if (
          validated.action === InterventionActionKind.Reinforce &&
          validated.reinforce
        ) {
          this.statusMessage = `${validated.reinforce.completedActionSummary} · ${validated.reinforce.progressDelta}`;
          this.statusIsError = false;
        }
      } catch {
        // Persistence failure must not look like an adopted suggestion.
      }

      const after = this.session.state.execution;
      if (
        before.activeRouteId !== after.activeRouteId ||
        before.currentStepId !== after.currentStepId ||
        before.mode !== after.mode
      ) {
        this.statusMessage = "AI 建议不得改变执行状态。";
        this.statusIsError = true;
      }
    } finally {
      this.inFlightByStep.delete(flightKey);
      release();
    }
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
