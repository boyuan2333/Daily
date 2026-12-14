import { AppState } from "../domain/models.js";
import {
  BehavioralEventKind,
  ExecutionMode,
  HistoryEventKind,
  LanguagePreference,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  RouteLifecycle,
  type BehavioralEvent,
  type CaptureEntry,
  type ExecutionSnapshot,
  type ExecutionState,
  type HistoryEvent,
  type PendingSuggestion,
  type Project,
  type Route,
  type Step,
  type TaskFlow,
  type TaskFlowStep,
} from "../domain/types.js";
import type { Id } from "../domain/ids.js";

/**
 * Fresh TypeScript schema document (step 2).
 * Does not migrate or read legacy C# SQLite databases.
 * Missing optional collections deserialize as empty defaults (legacy-field tolerance within this schema).
 */
export interface StateDocument {
  routes: Route[];
  execution: ExecutionState;
  snapshots: ExecutionSnapshot[];
  captures: CaptureEntry[];
  languagePreference: LanguagePreference;
  projects: Project[];
  history: HistoryEvent[];
  taskFlows: TaskFlow[];
  behavioralEvents: BehavioralEvent[];
  pendingSuggestions: PendingSuggestion[];
  aiInterventionEnabled: boolean;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value == null || Array.isArray(value)) {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return value;
}

function asStringOrNull(value: unknown, label: string): string | null {
  if (value == null) {
    return null;
  }
  return asString(value, label);
}

function asBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return value;
}

function asNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return value;
}

function asDate(value: unknown, label: string): Date {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return date;
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return value as T;
}

function asId(value: unknown, label: string): Id {
  return asString(value, label) as Id;
}

function asIdOrNull(value: unknown, label: string): Id | null {
  if (value == null) {
    return null;
  }
  return asId(value, label);
}

function asArray(value: unknown, label: string): unknown[] {
  if (value == null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`The persisted application state is invalid (${label}).`);
  }
  return value;
}

function parseStep(value: unknown): Step {
  const row = asRecord(value, "step");
  return {
    id: asId(row.id, "step.id"),
    position: asNumber(row.position, "step.position"),
    action: asString(row.action, "step.action"),
    completionStandard: asString(row.completionStandard, "step.completionStandard"),
    doNotDo: asString(row.doNotDo, "step.doNotDo"),
    fallbackAction: asStringOrNull(row.fallbackAction, "step.fallbackAction"),
    isCompleted: asBoolean(row.isCompleted, "step.isCompleted"),
    plannedDate: asStringOrNull(row.plannedDate, "step.plannedDate"),
    plannedTime: asStringOrNull(row.plannedTime, "step.plannedTime"),
  };
}

function parseTaskFlowStep(value: unknown): TaskFlowStep {
  const row = asRecord(value, "taskFlowStep");
  return {
    id: asId(row.id, "taskFlowStep.id"),
    position: asNumber(row.position, "taskFlowStep.position"),
    action: asString(row.action, "taskFlowStep.action"),
    completionStandard: asString(row.completionStandard, "taskFlowStep.completionStandard"),
    doNotDo: asString(row.doNotDo, "taskFlowStep.doNotDo"),
    fallbackAction: asStringOrNull(row.fallbackAction, "taskFlowStep.fallbackAction"),
  };
}

function parseRoute(value: unknown): Route {
  const row = asRecord(value, "route");
  return {
    id: asId(row.id, "route.id"),
    title: asString(row.title, "route.title"),
    steps: asArray(row.steps, "route.steps").map(parseStep),
    lifecycle: asEnum(row.lifecycle, Object.values(RouteLifecycle), "route.lifecycle"),
    projectId: asIdOrNull(row.projectId, "route.projectId"),
    sourceTaskFlowId: asIdOrNull(row.sourceTaskFlowId, "route.sourceTaskFlowId"),
    lifecycleBeforeArchive:
      row.lifecycleBeforeArchive == null
        ? null
        : asEnum(row.lifecycleBeforeArchive, Object.values(RouteLifecycle), "route.lifecycleBeforeArchive"),
  };
}

function parseExecution(value: unknown): ExecutionState {
  const row = asRecord(value, "execution");
  return {
    activeRouteId: asIdOrNull(row.activeRouteId, "execution.activeRouteId"),
    currentStepId: asIdOrNull(row.currentStepId, "execution.currentStepId"),
    mode: asEnum(row.mode ?? ExecutionMode.Normal, Object.values(ExecutionMode), "execution.mode"),
  };
}

function parseSnapshot(value: unknown): ExecutionSnapshot {
  const row = asRecord(value, "snapshot");
  return {
    id: asId(row.id, "snapshot.id"),
    routeId: asId(row.routeId, "snapshot.routeId"),
    stepId: asId(row.stepId, "snapshot.stepId"),
    currentAction: asString(row.currentAction, "snapshot.currentAction"),
    completionStandard: asString(row.completionStandard, "snapshot.completionStandard"),
    doNotDo: asString(row.doNotDo, "snapshot.doNotDo"),
    fallbackAction: asStringOrNull(row.fallbackAction, "snapshot.fallbackAction"),
    pausedAt: asDate(row.pausedAt, "snapshot.pausedAt"),
    note: asStringOrNull(row.note, "snapshot.note"),
  };
}

function parseCapture(value: unknown): CaptureEntry {
  const row = asRecord(value, "capture");
  return {
    id: asId(row.id, "capture.id"),
    rawText: asString(row.rawText, "capture.rawText"),
    capturedAt: asDate(row.capturedAt, "capture.capturedAt"),
    isArchived: asBoolean(row.isArchived, "capture.isArchived"),
    organizedText: asStringOrNull(row.organizedText, "capture.organizedText"),
  };
}

function parseProject(value: unknown): Project {
  const row = asRecord(value, "project");
  return {
    id: asId(row.id, "project.id"),
    name: asString(row.name, "project.name"),
  };
}

function parseHistory(value: unknown): HistoryEvent {
  const row = asRecord(value, "history");
  return {
    id: asId(row.id, "history.id"),
    kind: asEnum(row.kind, Object.values(HistoryEventKind), "history.kind"),
    routeId: asId(row.routeId, "history.routeId"),
    stepId: asIdOrNull(row.stepId, "history.stepId"),
    summary: asString(row.summary, "history.summary"),
    occurredAt: asDate(row.occurredAt, "history.occurredAt"),
  };
}

function parseTaskFlow(value: unknown): TaskFlow {
  const row = asRecord(value, "taskFlow");
  return {
    id: asId(row.id, "taskFlow.id"),
    title: asString(row.title, "taskFlow.title"),
    steps: asArray(row.steps, "taskFlow.steps").map(parseTaskFlowStep),
    projectId: asIdOrNull(row.projectId, "taskFlow.projectId"),
  };
}

function parseBehavioralEvent(value: unknown): BehavioralEvent {
  const row = asRecord(value, "behavioralEvent");
  return {
    id: asId(row.id, "behavioralEvent.id"),
    kind: asEnum(row.kind, Object.values(BehavioralEventKind), "behavioralEvent.kind"),
    routeId: asId(row.routeId, "behavioralEvent.routeId"),
    stepId: asId(row.stepId, "behavioralEvent.stepId"),
    occurredAt: asDate(row.occurredAt, "behavioralEvent.occurredAt"),
  };
}

function parsePendingSuggestion(value: unknown): PendingSuggestion {
  const row = asRecord(value, "pendingSuggestion");
  return {
    id: asId(row.id, "pendingSuggestion.id"),
    routeId: asId(row.routeId, "pendingSuggestion.routeId"),
    stepId: asIdOrNull(row.stepId, "pendingSuggestion.stepId"),
    kind: asEnum(row.kind, Object.values(PendingSuggestionKind), "pendingSuggestion.kind"),
    status: asEnum(row.status, Object.values(PendingSuggestionStatus), "pendingSuggestion.status"),
    payloadJson: asString(row.payloadJson, "pendingSuggestion.payloadJson"),
    createdAt: asDate(row.createdAt, "pendingSuggestion.createdAt"),
  };
}

export function stateToDocument(state: AppState): StateDocument {
  return {
    routes: state.routes.map((route) => ({ ...route, steps: route.steps.map((step) => ({ ...step })) })),
    execution: { ...state.execution },
    snapshots: state.snapshots.map((snapshot) => ({ ...snapshot })),
    captures: state.captures.map((capture) => ({ ...capture })),
    languagePreference: state.languagePreference,
    projects: state.projects.map((project) => ({ ...project })),
    history: state.history.map((event) => ({ ...event })),
    taskFlows: state.taskFlows.map((flow) => ({
      ...flow,
      steps: flow.steps.map((step) => ({ ...step })),
    })),
    behavioralEvents: state.behavioralEvents.map((event) => ({ ...event })),
    pendingSuggestions: state.pendingSuggestions.map((suggestion) => ({ ...suggestion })),
    aiInterventionEnabled: state.aiInterventionEnabled,
  };
}

export function serializeStateDocument(state: AppState): string {
  return JSON.stringify(stateToDocument(state), (_key, value) => {
    if (value instanceof Date) {
      return value.toISOString();
    }
    return value;
  });
}

export function parseStateDocument(payload: string): StateDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new Error("The persisted application state is invalid.");
  }
  const row = asRecord(parsed, "root");
  return {
    routes: asArray(row.routes, "routes").map(parseRoute),
    execution: parseExecution(row.execution ?? { activeRouteId: null, currentStepId: null, mode: ExecutionMode.Normal }),
    snapshots: asArray(row.snapshots, "snapshots").map(parseSnapshot),
    captures: asArray(row.captures, "captures").map(parseCapture),
    languagePreference: asEnum(
      row.languagePreference ?? LanguagePreference.FollowSystem,
      Object.values(LanguagePreference),
      "languagePreference",
    ),
    projects: asArray(row.projects, "projects").map(parseProject),
    history: asArray(row.history, "history").map(parseHistory),
    taskFlows: asArray(row.taskFlows, "taskFlows").map(parseTaskFlow),
    behavioralEvents: asArray(row.behavioralEvents, "behavioralEvents").map(parseBehavioralEvent),
    pendingSuggestions: asArray(row.pendingSuggestions, "pendingSuggestions").map(parsePendingSuggestion),
    aiInterventionEnabled: row.aiInterventionEnabled == null ? false : asBoolean(row.aiInterventionEnabled, "aiInterventionEnabled"),
  };
}

export function documentToState(document: StateDocument): AppState {
  return AppState.restore({
    routes: document.routes,
    execution: document.execution,
    snapshots: document.snapshots,
    captures: document.captures,
    languagePreference: document.languagePreference,
    projects: document.projects,
    history: document.history,
    taskFlows: document.taskFlows,
    behavioralEvents: document.behavioralEvents,
    pendingSuggestions: document.pendingSuggestions,
    aiInterventionEnabled: document.aiInterventionEnabled,
  }).recover();
}
