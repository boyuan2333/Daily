import { newId, type Id } from "./ids.js";
import {
  ExecutionMode,
  LanguagePreference,
  PendingSuggestionStatus,
  RouteLifecycle,
  type BehavioralEvent,
  type CaptureEntry,
  type DateOnly,
  type ExecutionSnapshot,
  type ExecutionState,
  type HistoryEvent,
  type PendingSuggestion,
  type Project,
  type Route,
  type Step,
  type TaskFlow,
  type TaskFlowStep,
  type TimeOnly,
} from "./types.js";

export function createProject(name: string): Project {
  const trimmed = name?.trim() ?? "";
  if (trimmed.length === 0) {
    throw new Error("A project name cannot be empty.");
  }
  return { id: newId(), name: trimmed };
}

export function createTaskFlowStep(
  action: string,
  completionStandard: string,
  doNotDo: string,
  fallbackAction: string | null = null,
): TaskFlowStep {
  return {
    id: newId(),
    position: 0,
    action,
    completionStandard,
    doNotDo,
    fallbackAction,
  };
}

export function createTaskFlow(title: string, steps: readonly TaskFlowStep[]): TaskFlow {
  const trimmed = title?.trim() ?? "";
  if (trimmed.length === 0) {
    throw new Error("A task flow title cannot be empty.");
  }
  const ordered = steps.map((step, index) => ({ ...step, position: index }));
  if (ordered.length === 0) {
    throw new Error("A task flow requires at least one step.");
  }
  return { id: newId(), title: trimmed, steps: ordered, projectId: null };
}

export function createStep(
  action: string,
  completionStandard: string,
  doNotDo: string,
  fallbackAction: string | null = null,
  plannedDate: DateOnly | null = null,
  plannedTime: TimeOnly | null = null,
): Step {
  return {
    id: newId(),
    position: 0,
    action,
    completionStandard,
    doNotDo,
    fallbackAction,
    isCompleted: false,
    plannedDate,
    plannedTime,
  };
}

function isStepLike(value: unknown): value is Step {
  return (
    typeof value === "object" &&
    value != null &&
    "action" in value &&
    "completionStandard" in value &&
    "isCompleted" in value
  );
}

/** C# `Route.Create(title, steps...)` / `Route.Create(title, projectId, steps)`. */
export function createRoute(title: string, ...rest: Array<Id | null | Step | readonly Step[]>): Route {
  let projectId: Id | null = null;
  let steps: readonly Step[] = [];

  if (rest.length === 0) {
    steps = [];
  } else if (Array.isArray(rest[0])) {
    steps = rest[0] as readonly Step[];
  } else if (isStepLike(rest[0])) {
    steps = rest as Step[];
  } else {
    projectId = rest[0] as Id | null;
    const remainder = rest.slice(1);
    if (remainder.length === 1 && Array.isArray(remainder[0])) {
      steps = remainder[0] as readonly Step[];
    } else {
      steps = remainder as Step[];
    }
  }

  return {
    id: newId(),
    title,
    steps: steps.map((step, index) => ({ ...step, position: index })),
    lifecycle: RouteLifecycle.Draft,
    projectId,
    sourceTaskFlowId: null,
    lifecycleBeforeArchive: null,
  };
}

export function currentStep(route: Route): Step | undefined {
  return [...route.steps]
    .filter((step) => !step.isCompleted)
    .sort((a, b) => a.position - b.position)[0];
}

export function createHistoryEvent(
  kind: HistoryEvent["kind"],
  routeId: Id,
  stepId: Id | null,
  summary: string,
  occurredAt: Date,
): HistoryEvent {
  return {
    id: newId(),
    kind,
    routeId,
    stepId,
    summary: summary ?? "",
    occurredAt,
  };
}

export function createBehavioralEvent(
  kind: BehavioralEvent["kind"],
  routeId: Id,
  stepId: Id,
  occurredAt: Date,
): BehavioralEvent {
  return { id: newId(), kind, routeId, stepId, occurredAt };
}

export function createPendingSuggestion(
  routeId: Id,
  stepId: Id | null,
  kind: PendingSuggestion["kind"],
  payloadJson: string,
  createdAt: Date,
): PendingSuggestion {
  return {
    id: newId(),
    routeId,
    stepId,
    kind,
    status: PendingSuggestionStatus.Pending,
    payloadJson: payloadJson ?? "",
    createdAt,
  };
}

export function createExecutionState(
  activeRouteId: Id | null = null,
  currentStepId: Id | null = null,
  mode: ExecutionMode = ExecutionMode.Normal,
): ExecutionState {
  return { activeRouteId, currentStepId, mode };
}

export interface AppStateData {
  readonly routes: readonly Route[];
  readonly execution: ExecutionState;
  readonly snapshots: readonly ExecutionSnapshot[];
  readonly captures: readonly CaptureEntry[];
  readonly languagePreference: LanguagePreference;
  readonly projects: readonly Project[];
  readonly history: readonly HistoryEvent[];
  readonly taskFlows: readonly TaskFlow[];
  readonly behavioralEvents: readonly BehavioralEvent[];
  readonly pendingSuggestions: readonly PendingSuggestion[];
  readonly aiInterventionEnabled: boolean;
}

export class AppState {
  readonly routes: readonly Route[];
  readonly execution: ExecutionState;
  readonly snapshots: readonly ExecutionSnapshot[];
  readonly captures: readonly CaptureEntry[];
  readonly languagePreference: LanguagePreference;
  readonly projects: readonly Project[];
  readonly history: readonly HistoryEvent[];
  readonly taskFlows: readonly TaskFlow[];
  readonly behavioralEvents: readonly BehavioralEvent[];
  readonly pendingSuggestions: readonly PendingSuggestion[];
  readonly aiInterventionEnabled: boolean;

  private constructor(data: AppStateData) {
    this.routes = data.routes;
    this.execution = data.execution;
    this.snapshots = data.snapshots;
    this.captures = data.captures;
    this.languagePreference = data.languagePreference;
    this.projects = data.projects;
    this.history = data.history;
    this.taskFlows = data.taskFlows;
    this.behavioralEvents = data.behavioralEvents;
    this.pendingSuggestions = data.pendingSuggestions;
    this.aiInterventionEnabled = data.aiInterventionEnabled;
  }

  static create(...routes: Route[]): AppState {
    const state = new AppState({
      routes: [...routes],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
      languagePreference: LanguagePreference.FollowSystem,
      projects: [],
      history: [],
      taskFlows: [],
      behavioralEvents: [],
      pendingSuggestions: [],
      aiInterventionEnabled: false,
    });
    state.validateInvariants();
    return state;
  }

  static restore(args: {
    routes: readonly Route[];
    execution: ExecutionState;
    snapshots: readonly ExecutionSnapshot[];
    captures: readonly CaptureEntry[];
    languagePreference?: LanguagePreference;
    projects?: readonly Project[];
    history?: readonly HistoryEvent[];
    taskFlows?: readonly TaskFlow[];
    behavioralEvents?: readonly BehavioralEvent[];
    pendingSuggestions?: readonly PendingSuggestion[];
    aiInterventionEnabled?: boolean;
  }): AppState {
    const routeArray = [...args.routes];
    let execution = args.execution;

    if (execution.activeRouteId != null) {
      const activeRoute = routeArray.find((route) => route.id === execution.activeRouteId);
      if (!activeRoute) {
        throw new Error("The persisted current step does not belong to the active route.");
      }
      if (
        execution.currentStepId != null &&
        activeRoute.steps.every((step) => step.id !== execution.currentStepId)
      ) {
        throw new Error("The persisted current step does not belong to the active route.");
      }

      const current = activeRoute.steps.find((step) => step.id === execution.currentStepId);
      if (current == null || current.isCompleted) {
        const recalculated = currentStep(activeRoute);
        if (!recalculated) {
          throw new Error("The active route has no unfinished step.");
        }
        execution = { ...execution, currentStepId: recalculated.id };
      }
    }

    const state = new AppState({
      routes: routeArray,
      execution,
      snapshots: [...args.snapshots],
      captures: [...args.captures],
      languagePreference: args.languagePreference ?? LanguagePreference.FollowSystem,
      projects: args.projects ? [...args.projects] : [],
      history: args.history ? [...args.history] : [],
      taskFlows: args.taskFlows ? [...args.taskFlows] : [],
      behavioralEvents: args.behavioralEvents ? [...args.behavioralEvents] : [],
      pendingSuggestions: args.pendingSuggestions ? [...args.pendingSuggestions] : [],
      aiInterventionEnabled: args.aiInterventionEnabled ?? false,
    });
    state.validateInvariants();
    return state;
  }

  route(routeId: Id): Route {
    const found = this.routes.find((route) => route.id === routeId);
    if (!found) {
      throw new Error("Sequence contains no matching element.");
    }
    return found;
  }

  newestValidSnapshotFor(routeId: Id): ExecutionSnapshot | undefined {
    return [...this.snapshots]
      .filter((snapshot) => snapshot.routeId === routeId)
      .filter((snapshot) =>
        this.routes.some(
          (route) =>
            route.id === snapshot.routeId &&
            route.steps.some((step) => step.id === snapshot.stepId && !step.isCompleted),
        ),
      )
      .sort((a, b) => b.pausedAt.getTime() - a.pausedAt.getTime())[0];
  }

  recover(): AppState {
    if (this.execution.activeRouteId == null) {
      return this;
    }
    const route = this.route(this.execution.activeRouteId);
    const stepId =
      this.newestValidSnapshotFor(this.execution.activeRouteId)?.stepId ?? currentStep(route)?.id;
    if (stepId == null) {
      throw new Error("The active route has no recoverable unfinished step.");
    }
    return this.with({
      routes: this.routes,
      execution: { ...this.execution, currentStepId: stepId },
    });
  }

  with(patch: Partial<AppStateData> & { routes: readonly Route[]; execution: ExecutionState }): AppState {
    const next = new AppState({
      routes: patch.routes,
      execution: patch.execution,
      snapshots: patch.snapshots ?? this.snapshots,
      captures: patch.captures ?? this.captures,
      languagePreference: patch.languagePreference ?? this.languagePreference,
      projects: patch.projects ?? this.projects,
      history: patch.history ?? this.history,
      taskFlows: patch.taskFlows ?? this.taskFlows,
      behavioralEvents: patch.behavioralEvents ?? this.behavioralEvents,
      pendingSuggestions: patch.pendingSuggestions ?? this.pendingSuggestions,
      aiInterventionEnabled: patch.aiInterventionEnabled ?? this.aiInterventionEnabled,
    });
    next.validateInvariants();
    return next;
  }

  validateInvariants(): void {
    const projectIds = new Set(this.projects.map((project) => project.id));
    if (projectIds.size !== this.projects.length) {
      throw new Error("Project IDs must be unique.");
    }

    for (const route of this.routes) {
      if (route.projectId != null && !this.projects.some((project) => project.id === route.projectId)) {
        throw new Error("A route can only reference a project that exists.");
      }
    }

    const activeRoutes = this.routes.filter((route) => route.lifecycle === RouteLifecycle.Active);

    if (this.execution.activeRouteId == null) {
      if (activeRoutes.length !== 0 || this.execution.currentStepId != null) {
        throw new Error("No active route requires no active lifecycle and no current step.");
      }
      return;
    }

    if (activeRoutes.length !== 1 || activeRoutes[0]!.id !== this.execution.activeRouteId) {
      throw new Error("activeRouteId must identify the only active route.");
    }

    const activeRoute = this.route(this.execution.activeRouteId);
    if (
      this.execution.currentStepId != null &&
      activeRoute.steps.every((step) => step.id !== this.execution.currentStepId)
    ) {
      throw new Error("Current step must belong to the active route.");
    }
  }
}
