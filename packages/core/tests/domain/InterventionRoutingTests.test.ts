import { describe, expect, it } from "vitest";
import { decideInterventionWindow } from "../../src/domain/intervention-routing.js";
import { InterventionWindow, type InterventionRoutingInput, type InterventionThresholds } from "../../src/domain/types.js";
import { newId } from "../../src/domain/ids.js";

const limits: InterventionThresholds = {
  stallMinutes: 30,
  stallEditCount: 3,
  stallPauseCount: 2,
  closureMinutes: 5,
  coldStartActionMaxLength: 20,
};

const now = new Date("2026-12-11T12:00:00.000Z");

function base(started: boolean): InterventionRoutingInput {
  return {
    hasActiveRoute: true,
    stepHasStarted: started,
    actionText: "Do the thing",
    completionStandard: "Done",
    minutesSinceLastCompletion: 0,
    editsSinceLastCompletionOnCurrentStep: 0,
    pauseCountOnCurrentStep: 0,
    justCompletedAt: null,
    justCompletedStepId: null,
    currentStepId: newId(),
    now,
  };
}

describe("InterventionRoutingTests", () => {
  it("Stable_progress_is_silent", () => {
    const window = decideInterventionWindow(
      {
        ...base(true),
        minutesSinceLastCompletion: 10,
        editsSinceLastCompletionOnCurrentStep: 0,
        pauseCountOnCurrentStep: 0,
      },
      limits,
    );

    expect(window).toBe(InterventionWindow.Silent);
  });

  it("Cold_start_when_unstarted_and_empty_standard", () => {
    const window = decideInterventionWindow(
      {
        ...base(false),
        completionStandard: "",
        actionText: "short",
        minutesSinceLastCompletion: null,
      },
      limits,
    );

    expect(window).toBe(InterventionWindow.ColdStart);
  });

  it("Stall_when_pause_threshold_reached", () => {
    const window = decideInterventionWindow(
      {
        ...base(true),
        minutesSinceLastCompletion: 5,
        pauseCountOnCurrentStep: 2,
        editsSinceLastCompletionOnCurrentStep: 0,
      },
      limits,
    );

    expect(window).toBe(InterventionWindow.Stall);
  });

  it("Closure_targets_just_completed_step_not_new_current", () => {
    const completedId = newId();
    const currentId = newId();
    const window = decideInterventionWindow(
      {
        ...base(false),
        justCompletedAt: new Date(now.getTime() - 60_000),
        justCompletedStepId: completedId,
        currentStepId: currentId,
        minutesSinceLastCompletion: 1,
      },
      limits,
    );

    expect(window).toBe(InterventionWindow.Closure);
  });

  it("Missing_data_without_signals_is_silent_when_started", () => {
    const window = decideInterventionWindow(
      {
        ...base(true),
        minutesSinceLastCompletion: null,
        editsSinceLastCompletionOnCurrentStep: 0,
        pauseCountOnCurrentStep: 0,
      },
      limits,
    );

    expect(window).toBe(InterventionWindow.Silent);
  });

  it("Alternate_thresholds_still_route", () => {
    const tight = { ...limits, stallMinutes: 5 };
    const window = decideInterventionWindow(
      {
        ...base(true),
        minutesSinceLastCompletion: 6,
        editsSinceLastCompletionOnCurrentStep: 0,
        pauseCountOnCurrentStep: 0,
      },
      tight,
    );

    expect(window).toBe(InterventionWindow.Stall);
  });
});