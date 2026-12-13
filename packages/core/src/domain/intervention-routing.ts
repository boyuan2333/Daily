import {
  InterventionWindow,
  type InterventionRoutingInput,
  type InterventionThresholds,
} from "./types.js";

export const DefaultInterventionThresholds: InterventionThresholds = {
  stallMinutes: 45,
  stallEditCount: 3,
  stallPauseCount: 2,
  closureMinutes: 5,
  coldStartActionMaxLength: 40,
};

function isStableProgress(input: InterventionRoutingInput, limits: InterventionThresholds): boolean {
  if (!input.hasActiveRoute || !input.stepHasStarted) {
    return false;
  }
  if (input.minutesSinceLastCompletion == null) {
    return false;
  }
  return (
    input.minutesSinceLastCompletion < limits.stallMinutes &&
    input.editsSinceLastCompletionOnCurrentStep < limits.stallEditCount &&
    input.pauseCountOnCurrentStep < limits.stallPauseCount
  );
}

function isColdStart(input: InterventionRoutingInput, limits: InterventionThresholds): boolean {
  if (input.stepHasStarted) {
    return false;
  }
  return (
    !input.completionStandard?.trim() ||
    (input.actionText?.length ?? 0) > limits.coldStartActionMaxLength ||
    !input.stepHasStarted
  );
}

function isStall(input: InterventionRoutingInput, limits: InterventionThresholds): boolean {
  if (!input.stepHasStarted) {
    return false;
  }
  const stalledByTime =
    input.minutesSinceLastCompletion != null && input.minutesSinceLastCompletion >= limits.stallMinutes;
  const stalledByEdits = input.editsSinceLastCompletionOnCurrentStep >= limits.stallEditCount;
  const stalledByPauses = input.pauseCountOnCurrentStep >= limits.stallPauseCount;
  return stalledByTime || stalledByEdits || stalledByPauses;
}

export function decideInterventionWindow(
  input: InterventionRoutingInput,
  thresholds: InterventionThresholds = DefaultInterventionThresholds,
): InterventionWindow {
  const limits = thresholds;

  if (!input.hasActiveRoute && input.justCompletedAt == null) {
    return InterventionWindow.Silent;
  }

  if (isStableProgress(input, limits)) {
    return InterventionWindow.Silent;
  }

  if (input.justCompletedAt != null && input.justCompletedStepId != null) {
    const age = input.now.getTime() - input.justCompletedAt.getTime();
    if (
      age >= 0 &&
      age <= limits.closureMinutes * 60_000 &&
      input.currentStepId !== input.justCompletedStepId
    ) {
      return InterventionWindow.Closure;
    }
  }

  if (!input.hasActiveRoute) {
    return InterventionWindow.Silent;
  }

  if (isColdStart(input, limits)) {
    return InterventionWindow.ColdStart;
  }

  if (isStall(input, limits)) {
    return InterventionWindow.Stall;
  }

  return InterventionWindow.Silent;
}
