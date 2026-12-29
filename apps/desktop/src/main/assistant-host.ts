import {
  PendingSuggestionKind,
  PendingSuggestionStatus,
  type AppState,
  type ExecutionMode,
  type ExecutionSession,
  type Id,
  type MicroSplitPayload,
  type RouteLifecycle,
  type Step,
  type UnblockPayload,
} from "@daily/core";
import type { StepDto } from "./desktop-snapshot.js";

/** The only capabilities the local assistant API may reach. */
export interface AssistantHost {
  readCurrent(): AssistantCurrent;
  submitSuggestion(submission: AssistantSuggestion): Promise<AssistantSubmitResult>;
}

export interface AssistantCurrent {
  readonly aiEnabled: boolean;
  readonly executionMode: ExecutionMode;
  readonly route: {
    readonly id: Id;
    readonly title: string;
    readonly lifecycle: RouteLifecycle;
    readonly steps: readonly StepDto[];
  } | null;
  readonly currentStep: StepDto | null;
}

export type AssistantSuggestion = { readonly routeId: Id; readonly stepId: Id } & (
  | { readonly kind: PendingSuggestionKind.MicroSplit; readonly payload: MicroSplitPayload }
  | { readonly kind: PendingSuggestionKind.Unblock; readonly payload: UnblockPayload }
);

export type AssistantRefusal =
  | "ai_disabled"
  | "not_current_step"
  | "suggestion_exists"
  | "persist_failed";

export type AssistantSubmitResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: AssistantRefusal };

class Refusal extends Error {
  constructor(readonly reason: AssistantRefusal) {
    super(reason);
  }
}

function toStepDto(step: Step): StepDto {
  return {
    id: step.id,
    position: step.position,
    action: step.action,
    completionStandard: step.completionStandard,
    doNotDo: step.doNotDo,
    fallbackAction: step.fallbackAction,
    isCompleted: step.isCompleted,
  };
}

function readCurrent(state: AppState): AssistantCurrent {
  const { activeRouteId, currentStepId, mode } = state.execution;
  const base = { aiEnabled: state.aiInterventionEnabled, executionMode: mode };
  if (activeRouteId == null) {
    return { ...base, route: null, currentStep: null };
  }
  const route = state.route(activeRouteId);
  const steps = route.steps
    .slice()
    .sort((a, b) => a.position - b.position)
    .map(toStepDto);
  return {
    ...base,
    route: { id: route.id, title: route.title, lifecycle: route.lifecycle, steps },
    currentStep: steps.find((step) => step.id === currentStepId) ?? null,
  };
}

function refusalFor(state: AppState, submission: AssistantSuggestion): AssistantRefusal | null {
  if (!state.aiInterventionEnabled) {
    return "ai_disabled";
  }
  if (
    state.execution.activeRouteId !== submission.routeId ||
    state.execution.currentStepId !== submission.stepId
  ) {
    return "not_current_step";
  }
  const taken = state.pendingSuggestions.some(
    (item) =>
      item.routeId === submission.routeId &&
      item.stepId === submission.stepId &&
      (item.status === PendingSuggestionStatus.Pending ||
        item.status === PendingSuggestionStatus.Struck),
  );
  return taken ? "suggestion_exists" : null;
}

export function createAssistantHost(
  session: ExecutionSession,
  onSubmitted: () => void,
): AssistantHost {
  return {
    readCurrent: () => readCurrent(session.state),
    async submitSuggestion(submission) {
      try {
        await session.createPendingSuggestion(
          submission.routeId,
          submission.stepId,
          submission.kind,
          JSON.stringify(submission.payload),
          new Date(),
          (state) => {
            const reason = refusalFor(state, submission);
            if (reason) {
              throw new Refusal(reason);
            }
          },
        );
      } catch (error) {
        return { ok: false, reason: error instanceof Refusal ? error.reason : "persist_failed" };
      }
      onSubmitted();
      return { ok: true };
    },
  };
}
