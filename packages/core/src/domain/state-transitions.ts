import { newId, type Id } from "./ids.js";
import {
  AppState,
  createBehavioralEvent,
  createHistoryEvent,
  createPendingSuggestion,
  createProject,
  createTaskFlow,
  createTaskFlowStep,
  currentStep,
} from "./models.js";
import {
  BehavioralEventKind,
  ExecutionMode,
  HistoryEventKind,
  LanguagePreference,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  RouteLifecycle,
  type CaptureEntry,
  type DateOnly,
  type ExecutionSnapshot,
  type Route,
  type Step,
  type TaskFlow,
  type TimeOnly,
} from "./types.js";

function ensureStepBelongsToRoute(state: AppState, routeId: Id, stepId: Id): Step {
  const route = state.route(routeId);
  const step = route.steps.find((item) => item.id === stepId);
  if (!step) {
    throw new Error("The step does not belong to the route.");
  }
  return step;
}

function appendBehavioralEvent(state: AppState, behavioralEvent: ReturnType<typeof createBehavioralEvent>): AppState {
  return state.with({
    routes: state.routes,
    execution: state.execution,
    behavioralEvents: [...state.behavioralEvents, behavioralEvent],
  });
}

export const StateTransitions = {
  addRoute(state: AppState, route: Route): AppState {
    if (state.routes.some((existing) => existing.id === route.id)) {
      throw new Error("A route with the same ID already exists.");
    }
    if (route.lifecycle !== RouteLifecycle.Draft || route.steps.length === 0) {
      throw new Error("A new route must be a draft with at least one step.");
    }
    return state.with({ routes: [...state.routes, route], execution: state.execution });
  },

  addTaskFlow(state: AppState, flow: TaskFlow): AppState {
    if (state.taskFlows.some((existing) => existing.id === flow.id)) {
      throw new Error("A task flow with the same ID already exists.");
    }
    if (!flow.title.trim() || flow.steps.length === 0) {
      throw new Error("A task flow requires a title and at least one step.");
    }
    return state.with({
      routes: state.routes,
      execution: state.execution,
      taskFlows: [...state.taskFlows, flow],
    });
  },

  createTaskFlowFromRoute(state: AppState, routeId: Id, title: string): AppState {
    const route = state.route(routeId);
    const flow = createTaskFlow(
      title,
      route.steps.map((step) =>
        createTaskFlowStep(step.action, step.completionStandard, step.doNotDo, step.fallbackAction),
      ),
    );
    return StateTransitions.addTaskFlow(state, flow);
  },

  startTaskFlow(state: AppState, taskFlowId: Id, startedAt: Date, note: string | null = null): AppState {
    const flow = state.taskFlows.find((item) => item.id === taskFlowId);
    if (!flow) {
      throw new Error("The task flow does not exist.");
    }

    const unfinished = state.routes.find(
      (route) =>
        route.sourceTaskFlowId === flow.id &&
        (route.lifecycle === RouteLifecycle.Draft ||
          route.lifecycle === RouteLifecycle.Active ||
          route.lifecycle === RouteLifecycle.Paused),
    );
    if (unfinished) {
      return state.execution.activeRouteId === unfinished.id
        ? state
        : StateTransitions.selectActiveRouteAt(state, unfinished.id, startedAt, note);
    }

    const instance: Route = {
      id: newId(),
      title: flow.title,
      steps: [...flow.steps]
        .sort((a, b) => a.position - b.position)
        .map((step, index) => ({
          id: newId(),
          position: index,
          action: step.action,
          completionStandard: step.completionStandard,
          doNotDo: step.doNotDo,
          fallbackAction: step.fallbackAction,
          isCompleted: false,
          plannedDate: null,
          plannedTime: null,
        })),
      lifecycle: RouteLifecycle.Draft,
      projectId: flow.projectId,
      sourceTaskFlowId: flow.id,
      lifecycleBeforeArchive: null,
    };

    return StateTransitions.selectActiveRouteAt(
      StateTransitions.addRoute(state, instance),
      instance.id,
      startedAt,
      note,
    );
  },

  updateRoute(state: AppState, routeId: Id, title: string, steps: readonly Step[]): AppState {
    if (!title.trim() || steps.length === 0 || new Set(steps.map((step) => step.id)).size !== steps.length) {
      throw new Error("A route update requires a title and distinct ordered steps.");
    }

    const route = state.route(routeId);
    const protectedSnapshot = state.newestValidSnapshotFor(routeId);
    if (protectedSnapshot && steps.every((step) => step.id !== protectedSnapshot.stepId)) {
      throw new Error("The newest return anchor's step must be retained or explicitly resolved.");
    }

    if (
      state.execution.activeRouteId === routeId &&
      state.execution.currentStepId != null &&
      steps.every((step) => step.id !== state.execution.currentStepId)
    ) {
      throw new Error("The active current step must be retained.");
    }

    const updated: Route = {
      ...route,
      title: title.trim(),
      steps: steps.map((step, index) => ({ ...step, position: index })),
    };
    return state.with({
      routes: state.routes.map((item) => (item.id === routeId ? updated : item)),
      execution: state.execution,
    });
  },

  setStepDate(
    state: AppState,
    routeId: Id,
    stepId: Id,
    plannedDate: DateOnly | null,
    plannedTime: TimeOnly | null,
  ): AppState {
    const route = state.route(routeId);
    if (route.steps.every((step) => step.id !== stepId)) {
      throw new Error("The step does not belong to the route.");
    }
    if (plannedDate == null && plannedTime != null) {
      throw new Error("A planned time requires a planned date.");
    }

    return state.with({
      routes: state.routes.map((item) =>
        item.id === routeId
          ? {
              ...item,
              steps: item.steps.map((step) =>
                step.id === stepId ? { ...step, plannedDate, plannedTime } : step,
              ),
            }
          : item,
      ),
      execution: state.execution,
    });
  },

  setRouteProject(state: AppState, routeId: Id, projectName: string | null | undefined): AppState {
    state.route(routeId);
    const normalized = !projectName || !projectName.trim() ? null : projectName.trim();
    if (normalized == null) {
      return state.with({
        routes: state.routes.map((item) => (item.id === routeId ? { ...item, projectId: null } : item)),
        execution: state.execution,
      });
    }

    let project = state.projects.find(
      (candidate) => candidate.name.localeCompare(normalized, undefined, { sensitivity: "accent" }) === 0
        || candidate.name.toLowerCase() === normalized.toLowerCase(),
    );
    let projects = state.projects;
    if (!project) {
      project = createProject(normalized);
      projects = [...projects, project];
    }

    return state.with({
      routes: state.routes.map((item) =>
        item.id === routeId ? { ...item, projectId: project!.id } : item,
      ),
      execution: state.execution,
      projects,
    });
  },

  archiveRoute(state: AppState, routeId: Id): AppState {
    if (state.execution.activeRouteId === routeId) {
      throw new Error("The active route cannot be archived.");
    }
    const target = state.route(routeId);
    if (target.lifecycle === RouteLifecycle.Archived) {
      throw new Error("The route is already archived.");
    }
    return state.with({
      routes: state.routes.map((route) =>
        route.id === routeId
          ? {
              ...route,
              lifecycle: RouteLifecycle.Archived,
              lifecycleBeforeArchive: route.lifecycle,
            }
          : route,
      ),
      execution: state.execution,
    });
  },

  restoreArchivedRoute(state: AppState, routeId: Id): AppState {
    const target = state.route(routeId);
    if (target.lifecycle !== RouteLifecycle.Archived) {
      throw new Error("Only an archived route can be restored.");
    }
    let restoredLifecycle = target.lifecycleBeforeArchive ?? RouteLifecycle.Draft;
    if (restoredLifecycle === RouteLifecycle.Active) {
      restoredLifecycle = RouteLifecycle.Paused;
    }
    return state.with({
      routes: state.routes.map((route) =>
        route.id === routeId
          ? { ...route, lifecycle: restoredLifecycle, lifecycleBeforeArchive: null }
          : route,
      ),
      execution: state.execution,
    });
  },

  archiveCapture(state: AppState, captureId: Id): AppState {
    if (state.captures.every((capture) => capture.id !== captureId)) {
      throw new Error("The capture does not exist.");
    }
    return state.with({
      routes: state.routes,
      execution: state.execution,
      captures: state.captures.map((capture) =>
        capture.id === captureId ? { ...capture, isArchived: true } : capture,
      ),
    });
  },

  restoreArchivedCapture(state: AppState, captureId: Id): AppState {
    const target = state.captures.find((capture) => capture.id === captureId);
    if (!target || !target.isArchived) {
      throw new Error("Only an archived capture can be restored.");
    }
    return state.with({
      routes: state.routes,
      execution: state.execution,
      captures: state.captures.map((capture) =>
        capture.id === captureId ? { ...capture, isArchived: false } : capture,
      ),
    });
  },

  convertCaptureToRoute(state: AppState, captureId: Id, route: Route): AppState {
    const capture = state.captures.find((item) => item.id === captureId);
    if (!capture || capture.isArchived) {
      throw new Error("Only an unarchived capture can be converted.");
    }
    return StateTransitions.archiveCapture(StateTransitions.addRoute(state, route), captureId);
  },

  selectActiveRoute(state: AppState, routeId: Id): AppState {
    if (state.execution.activeRouteId != null && state.execution.activeRouteId !== routeId) {
      throw new Error("Switching an active route requires a durable pause anchor.");
    }
    return StateTransitions.selectActiveRouteAt(state, routeId, null);
  },

  selectActiveRouteAt(
    state: AppState,
    routeId: Id,
    switchedAt: Date | null,
    note: string | null = null,
  ): AppState {
    const selected = state.route(routeId);
    if (
      selected.lifecycle === RouteLifecycle.Completed ||
      selected.lifecycle === RouteLifecycle.Archived ||
      !currentStep(selected)
    ) {
      throw new Error("Only a route with an unfinished step can become active.");
    }

    let snapshots = state.snapshots;
    let history = state.history;
    if (switchedAt != null && state.execution.activeRouteId != null && state.execution.currentStepId != null) {
      const previousRoute = state.route(state.execution.activeRouteId);
      const previousStep = previousRoute.steps.find((step) => step.id === state.execution.currentStepId)!;
      const snapshot: ExecutionSnapshot = {
        id: newId(),
        routeId: previousRoute.id,
        stepId: previousStep.id,
        currentAction: previousStep.action,
        completionStandard: previousStep.completionStandard,
        doNotDo: previousStep.doNotDo,
        fallbackAction: previousStep.fallbackAction,
        pausedAt: switchedAt,
        note,
      };
      snapshots = [...snapshots, snapshot];
      history = [
        ...history,
        createHistoryEvent(HistoryEventKind.Paused, previousRoute.id, previousStep.id, previousRoute.title, switchedAt),
      ];
    }

    if (
      switchedAt != null &&
      (selected.lifecycle === RouteLifecycle.Draft || selected.lifecycle === RouteLifecycle.Paused)
    ) {
      history = [
        ...history,
        createHistoryEvent(
          selected.lifecycle === RouteLifecycle.Paused
            ? HistoryEventKind.RouteResumed
            : HistoryEventKind.RouteStarted,
          selected.id,
          currentStep(selected)?.id ?? null,
          selected.title,
          switchedAt,
        ),
      ];
    }

    const routes = state.routes.map((route) => ({
      ...route,
      lifecycle:
        route.id === routeId
          ? RouteLifecycle.Active
          : route.lifecycle === RouteLifecycle.Active
            ? RouteLifecycle.Paused
            : route.lifecycle,
    }));

    return state.with({
      routes,
      execution: {
        activeRouteId: routeId,
        currentStepId: currentStep(selected)?.id ?? null,
        mode: ExecutionMode.Normal,
      },
      snapshots,
      history,
    });
  },

  capture(state: AppState, rawText: string, capturedAt: Date): AppState {
    if (rawText == null || rawText === "") {
      throw new Error("Capture text cannot be empty.");
    }
    const entry: CaptureEntry = {
      id: newId(),
      rawText,
      capturedAt,
      isArchived: false,
      organizedText: null,
    };
    return state.with({
      routes: state.routes,
      execution: state.execution,
      captures: [...state.captures, entry],
    });
  },

  organizeCapture(state: AppState, captureId: Id, organizedText: string | null): AppState {
    if (state.captures.every((capture) => capture.id !== captureId)) {
      throw new Error("The capture does not exist.");
    }
    const normalized = !organizedText || !organizedText.trim() ? null : organizedText;
    return state.with({
      routes: state.routes,
      execution: state.execution,
      captures: state.captures.map((capture) =>
        capture.id === captureId ? { ...capture, organizedText: normalized } : capture,
      ),
    });
  },

  setLanguagePreference(state: AppState, preference: LanguagePreference): AppState {
    return state.with({
      routes: state.routes,
      execution: state.execution,
      languagePreference: preference,
    });
  },

  pause(state: AppState, pausedAt: Date, note: string | null = null): AppState {
    const routeId = state.execution.activeRouteId;
    const stepId = state.execution.currentStepId;
    if (routeId == null) {
      throw new Error("Cannot pause without an active route.");
    }
    if (stepId == null) {
      throw new Error("Cannot pause without a current step.");
    }
    const route = state.route(routeId);
    const step = route.steps.find((item) => item.id === stepId)!;
    const snapshot: ExecutionSnapshot = {
      id: newId(),
      routeId: route.id,
      stepId: step.id,
      currentAction: step.action,
      completionStandard: step.completionStandard,
      doNotDo: step.doNotDo,
      fallbackAction: step.fallbackAction,
      pausedAt,
      note,
    };
    return state.with({
      routes: state.routes,
      execution: state.execution,
      snapshots: [...state.snapshots, snapshot],
      history: [
        ...state.history,
        createHistoryEvent(HistoryEventKind.Paused, route.id, step.id, route.title, pausedAt),
      ],
    });
  },

  recordBlockAndPause(state: AppState, blockDescription: string, pausedAt: Date): AppState {
    const sentenceMarks = [...(blockDescription ?? "")].filter(
      (c) => c === "." || c === "!" || c === "?",
    ).length;
    if (
      !blockDescription?.trim() ||
      blockDescription.includes("\n") ||
      blockDescription.includes("\r") ||
      sentenceMarks > 1
    ) {
      throw new Error("The block description must be one sentence.");
    }

    const paused = StateTransitions.pause(state, pausedAt, blockDescription);
    return paused.with({
      routes: paused.routes,
      execution: { ...paused.execution, mode: ExecutionMode.Blocked },
    });
  },

  returnFromBlocked(state: AppState): AppState {
    if (state.execution.mode !== ExecutionMode.Blocked) {
      throw new Error("No blocked action is currently active.");
    }
    return state.with({
      routes: state.routes,
      execution: { ...state.execution, mode: ExecutionMode.Normal },
    });
  },

  completeCurrentStep(state: AppState, completedAt: Date): AppState {
    if (state.execution.mode !== ExecutionMode.Normal) {
      throw new Error("Only a normal current action can be completed.");
    }
    const routeId = state.execution.activeRouteId;
    const stepId = state.execution.currentStepId;
    if (routeId == null) {
      throw new Error("Cannot complete without an active route.");
    }
    if (stepId == null) {
      throw new Error("Cannot complete without a current step.");
    }
    const route = state.route(routeId);
    const step = route.steps.find((candidate) => candidate.id === stepId)!;
    const steps = route.steps.map((candidate) =>
      candidate.id === stepId ? { ...candidate, isCompleted: true } : candidate,
    );
    const updated: Route = { ...route, steps };
    const next = currentStep(updated);
    if (!next) {
      const completed = state.routes.map((item) =>
        item.id === routeId ? { ...updated, lifecycle: RouteLifecycle.Completed } : item,
      );
      const history = [
        ...state.history,
        createHistoryEvent(HistoryEventKind.StepCompleted, routeId, stepId, step.action, completedAt),
        createHistoryEvent(HistoryEventKind.RouteCompleted, routeId, stepId, route.title, completedAt),
      ];
      return state.with({
        routes: completed,
        execution: { activeRouteId: null, currentStepId: null, mode: ExecutionMode.Normal },
        history,
      });
    }

    const active = state.routes.map((item) =>
      item.id === routeId ? { ...updated, lifecycle: RouteLifecycle.Active } : item,
    );
    return state.with({
      routes: active,
      execution: { activeRouteId: routeId, currentStepId: next.id, mode: ExecutionMode.Normal },
      history: [
        ...state.history,
        createHistoryEvent(HistoryEventKind.StepCompleted, routeId, stepId, step.action, completedAt),
      ],
    });
  },

  startFallback(state: AppState): AppState {
    if (state.execution.mode !== ExecutionMode.Normal) {
      throw new Error("A fallback can only start from the normal current action.");
    }
    const routeId = state.execution.activeRouteId;
    const stepId = state.execution.currentStepId;
    if (routeId == null) {
      throw new Error("Cannot enter fallback without an active route.");
    }
    if (stepId == null) {
      throw new Error("Cannot enter fallback without a current step.");
    }
    const step = state.route(routeId).steps.find((item) => item.id === stepId)!;
    if (step.fallbackAction == null) {
      throw new Error("The current step has no prepared fallback.");
    }
    return state.with({
      routes: state.routes,
      execution: { activeRouteId: routeId, currentStepId: stepId, mode: ExecutionMode.Fallback },
    });
  },

  completeFallback(state: AppState): AppState {
    if (state.execution.mode !== ExecutionMode.Fallback) {
      throw new Error("No fallback is currently active.");
    }
    return state.with({
      routes: state.routes,
      execution: { ...state.execution, mode: ExecutionMode.Normal },
    });
  },

  recordGuideStepShown(state: AppState, routeId: Id, stepId: Id, occurredAt: Date): AppState {
    ensureStepBelongsToRoute(state, routeId, stepId);
    return appendBehavioralEvent(
      state,
      createBehavioralEvent(BehavioralEventKind.GuideStepShown, routeId, stepId, occurredAt),
    );
  },

  recordUnfinishedStepEdited(state: AppState, routeId: Id, stepId: Id, occurredAt: Date): AppState {
    const step = ensureStepBelongsToRoute(state, routeId, stepId);
    if (step.isCompleted) {
      throw new Error("Only an unfinished step can record a planning edit event.");
    }
    return appendBehavioralEvent(
      state,
      createBehavioralEvent(BehavioralEventKind.UnfinishedStepEdited, routeId, stepId, occurredAt),
    );
  },

  setAiInterventionEnabled(state: AppState, enabled: boolean): AppState {
    return state.with({
      routes: state.routes,
      execution: state.execution,
      aiInterventionEnabled: enabled,
    });
  },

  createPendingSuggestion(
    state: AppState,
    routeId: Id,
    stepId: Id | null,
    kind: PendingSuggestionKind,
    payloadJson: string,
    createdAt: Date,
  ): AppState {
    state.route(routeId);
    if (stepId != null) {
      ensureStepBelongsToRoute(state, routeId, stepId);
    }
    const suggestion = createPendingSuggestion(routeId, stepId, kind, payloadJson, createdAt);
    return state.with({
      routes: state.routes,
      execution: state.execution,
      pendingSuggestions: [...state.pendingSuggestions, suggestion],
    });
  },

  strikePendingSuggestion(state: AppState, suggestionId: Id): AppState {
    const target = state.pendingSuggestions.find((item) => item.id === suggestionId);
    if (!target) {
      throw new Error("The pending suggestion does not exist.");
    }
    if (target.status !== PendingSuggestionStatus.Pending) {
      throw new Error("Only a pending suggestion can be struck.");
    }
    return state.with({
      routes: state.routes,
      execution: state.execution,
      pendingSuggestions: state.pendingSuggestions.map((item) =>
        item.id === suggestionId ? { ...item, status: PendingSuggestionStatus.Struck } : item,
      ),
    });
  },

  adoptMicroSplitSuggestion(state: AppState, suggestionId: Id, stepsToInsert: readonly Step[]): AppState {
    const target = state.pendingSuggestions.find((item) => item.id === suggestionId);
    if (!target) {
      throw new Error("The pending suggestion does not exist.");
    }
    if (target.status !== PendingSuggestionStatus.Pending) {
      throw new Error("Only a pending suggestion can be adopted.");
    }
    if (target.kind !== PendingSuggestionKind.MicroSplit) {
      throw new Error("Only a micro-split suggestion can insert steps.");
    }
    if (stepsToInsert.length === 0 || stepsToInsert.some((step) => step.isCompleted)) {
      throw new Error("Adopted steps must be unfinished and non-empty.");
    }

    const route = state.route(target.routeId);
    const merged = [...route.steps];
    let index: number;
    if (target.stepId != null) {
      const anchorIndex = merged.findIndex((step) => step.id === target.stepId);
      if (anchorIndex < 0) {
        throw new Error("The suggestion anchor step must still belong to the route.");
      }
      index = anchorIndex + 1;
    } else {
      const firstUnfinished = merged.findIndex((step) => !step.isCompleted);
      index = firstUnfinished < 0 ? merged.length : firstUnfinished;
    }

    merged.splice(index, 0, ...stepsToInsert);
    const updated = StateTransitions.updateRoute(state, route.id, route.title, merged);
    return updated.with({
      routes: updated.routes,
      execution: updated.execution,
      pendingSuggestions: updated.pendingSuggestions.map((item) =>
        item.id === suggestionId ? { ...item, status: PendingSuggestionStatus.Adopted } : item,
      ),
    });
  },
};
