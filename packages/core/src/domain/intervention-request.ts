import { BehavioralTelemetry } from "./behavioral-telemetry.js";
import { currentStep, type AppState } from "./models.js";
import {
  decideInterventionWindow,
  DefaultInterventionThresholds,
} from "./intervention-routing.js";
import {
  BehavioralEventKind,
  HistoryEventKind,
  InterventionWindow,
  type HistoryEvent,
  type InterventionRequest,
  type InterventionRoutingInput,
  type InterventionThresholds,
  type Step,
} from "./types.js";
import type { Id } from "./ids.js";

/** Implementation default for `recentCompletionCount`; not a product-locked threshold. */
export const RecentCompletionWindowMs = 24 * 60 * 60 * 1000;

export interface AssembledIntervention {
  readonly window: InterventionWindow;
  readonly request: InterventionRequest | null;
  readonly routeId: Id | null;
  readonly stepId: Id | null;
}

function lastStepCompleted(history: readonly HistoryEvent[]): HistoryEvent | null {
  return (
    [...history]
      .filter((item) => item.kind === HistoryEventKind.StepCompleted)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0] ?? null
  );
}

function pauseCountOnStep(history: readonly HistoryEvent[], stepId: Id): number {
  return history.filter(
    (item) => item.kind === HistoryEventKind.Paused && item.stepId === stepId,
  ).length;
}

function stepHasStarted(state: AppState, stepId: Id): boolean {
  return state.behavioralEvents.some(
    (item) => item.kind === BehavioralEventKind.GuideStepShown && item.stepId === stepId,
  );
}

function orderedSteps(steps: readonly Step[]): Step[] {
  return steps.slice().sort((a, b) => a.position - b.position);
}

function stepIndexOf(steps: readonly Step[], stepId: Id): number {
  const index = orderedSteps(steps).findIndex((step) => step.id === stepId);
  return index < 0 ? 1 : index + 1;
}

export function buildInterventionRoutingInput(
  state: AppState,
  now: Date,
): InterventionRoutingInput {
  const lastCompleted = lastStepCompleted(state.history);
  const activeRouteId = state.execution.activeRouteId;
  const route = activeRouteId == null ? null : (state.routes.find((item) => item.id === activeRouteId) ?? null);
  const step =
    route == null || state.execution.currentStepId == null
      ? (route == null ? undefined : currentStep(route))
      : (route.steps.find((item) => item.id === state.execution.currentStepId) ?? currentStep(route));

  return {
    hasActiveRoute: activeRouteId != null && route != null,
    stepHasStarted: step != null && stepHasStarted(state, step.id),
    actionText: step?.action ?? "",
    completionStandard: step?.completionStandard ?? "",
    minutesSinceLastCompletion: BehavioralTelemetry.minutesSinceLastCompletion(state.history, now),
    editsSinceLastCompletionOnCurrentStep:
      step == null
        ? 0
        : BehavioralTelemetry.editsSinceLastCompletionOnStep(
            state.behavioralEvents,
            state.history,
            step.id,
          ),
    pauseCountOnCurrentStep: step == null ? 0 : pauseCountOnStep(state.history, step.id),
    justCompletedAt: lastCompleted?.occurredAt ?? null,
    justCompletedStepId: lastCompleted?.stepId ?? null,
    currentStepId: state.execution.currentStepId,
    now,
  };
}

function telemetryFor(state: AppState, now: Date, stepId: Id | null) {
  return {
    minutesSinceLastCompletion: BehavioralTelemetry.minutesSinceLastCompletion(state.history, now),
    pauseOrDeferCountOnCurrentStep: stepId == null ? 0 : pauseCountOnStep(state.history, stepId),
    editsSinceLastCompletionOnCurrentStep:
      stepId == null
        ? 0
        : BehavioralTelemetry.editsSinceLastCompletionOnStep(
            state.behavioralEvents,
            state.history,
            stepId,
          ),
    recentCompletionCount: BehavioralTelemetry.recentCompletionCount(
      state.history,
      now,
      RecentCompletionWindowMs,
    ),
  };
}

function taskContextFor(routeTitle: string, steps: readonly Step[], step: Step, justCompletedActionText: string | null) {
  return {
    routeTitle,
    stepIndex: stepIndexOf(steps, step.id),
    stepCount: Math.max(1, steps.length),
    actionText: step.action,
    completionStandard: step.completionStandard,
    doNotDo: step.doNotDo,
    fallbackAction: step.fallbackAction,
    justCompletedActionText,
    captureRawText: null,
  };
}

/**
 * Assemble a minimized intervention request from local state.
 * Returns no request for the silence window so callers cannot outbound on silence.
 */
export function assembleIntervention(
  state: AppState,
  now: Date,
  thresholds: InterventionThresholds = DefaultInterventionThresholds,
): AssembledIntervention {
  const routing = buildInterventionRoutingInput(state, now);
  const window = decideInterventionWindow(routing, thresholds);
  if (window === InterventionWindow.Silent) {
    return { window, request: null, routeId: state.execution.activeRouteId, stepId: state.execution.currentStepId };
  }

  if (window === InterventionWindow.Closure) {
    const lastCompleted = lastStepCompleted(state.history);
    if (lastCompleted?.stepId == null) {
      return { window: InterventionWindow.Silent, request: null, routeId: null, stepId: null };
    }
    const route = state.routes.find((item) => item.id === lastCompleted.routeId);
    const step = route?.steps.find((item) => item.id === lastCompleted.stepId);
    if (!route || !step) {
      return { window: InterventionWindow.Silent, request: null, routeId: null, stepId: null };
    }
    return {
      window,
      request: {
        schemaVersion: 1,
        window,
        telemetry: telemetryFor(state, now, step.id),
        taskContext: taskContextFor(route.title, route.steps, step, step.action),
      },
      routeId: route.id,
      stepId: step.id,
    };
  }

  const routeId = state.execution.activeRouteId;
  if (routeId == null) {
    return { window: InterventionWindow.Silent, request: null, routeId: null, stepId: null };
  }
  const route = state.routes.find((item) => item.id === routeId);
  const step =
    route == null
      ? undefined
      : (route.steps.find((item) => item.id === state.execution.currentStepId) ?? currentStep(route));
  if (!route || !step || !step.action.trim()) {
    return { window: InterventionWindow.Silent, request: null, routeId, stepId: step?.id ?? null };
  }

  return {
    window,
    request: {
      schemaVersion: 1,
      window,
      telemetry: telemetryFor(state, now, step.id),
      taskContext: taskContextFor(route.title, route.steps, step, null),
    },
    routeId: route.id,
    stepId: step.id,
  };
}
