import type { AppState } from "../domain/models.js";
import { ExecutionMode } from "../domain/types.js";

export enum GuideScreen {
  NoActiveRoute = "NoActiveRoute",
  CurrentAction = "CurrentAction",
  Fallback = "Fallback",
  Blocked = "Blocked",
}

export interface GuidePresentation {
  readonly screen: GuideScreen;
  readonly routeTitle: string | null;
  readonly stepProgress: string | null;
  readonly action: string | null;
  readonly completionStandard: string | null;
  readonly doNotDo: string | null;
  readonly canCapture: boolean;
  readonly canPause: boolean;
  readonly canCompleteCurrentStep: boolean;
  readonly canStartFallback: boolean;
  readonly canCompleteFallback: boolean;
  readonly canReturnFromBlocked: boolean;
}

export function guidePresentationFrom(state: AppState): GuidePresentation {
  const routeId = state.execution.activeRouteId;
  const stepId = state.execution.currentStepId;
  if (routeId == null || stepId == null) {
    return {
      screen: GuideScreen.NoActiveRoute,
      routeTitle: null,
      stepProgress: null,
      action: null,
      completionStandard: null,
      doNotDo: null,
      canCapture: true,
      canPause: false,
      canCompleteCurrentStep: false,
      canStartFallback: false,
      canCompleteFallback: false,
      canReturnFromBlocked: false,
    };
  }

  const route = state.route(routeId);
  const step = route.steps.find((candidate) => candidate.id === stepId)!;
  const stepProgress = `${route.steps.filter((c) => c.isCompleted).length + 1}/${route.steps.length} 步`;

  switch (state.execution.mode) {
    case ExecutionMode.Fallback:
      return {
        screen: GuideScreen.Fallback,
        routeTitle: route.title,
        stepProgress,
        action: step.fallbackAction,
        completionStandard: null,
        doNotDo: null,
        canCapture: true,
        canPause: false,
        canCompleteCurrentStep: false,
        canStartFallback: false,
        canCompleteFallback: true,
        canReturnFromBlocked: false,
      };
    case ExecutionMode.Blocked:
      return {
        screen: GuideScreen.Blocked,
        routeTitle: route.title,
        stepProgress,
        action: null,
        completionStandard: null,
        doNotDo: null,
        canCapture: false,
        canPause: true,
        canCompleteCurrentStep: false,
        canStartFallback: false,
        canCompleteFallback: false,
        canReturnFromBlocked: true,
      };
    default:
      return {
        screen: GuideScreen.CurrentAction,
        routeTitle: route.title,
        stepProgress,
        action: step.action,
        completionStandard: step.completionStandard,
        doNotDo: step.doNotDo,
        canCapture: true,
        canPause: true,
        canCompleteCurrentStep: true,
        canStartFallback: step.fallbackAction != null,
        canCompleteFallback: false,
        canReturnFromBlocked: false,
      };
  }
}
