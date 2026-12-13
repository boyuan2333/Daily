import { describe, expect, it } from "vitest";
import { dispatchIntervention, NoOpInterventionProvider, type InterventionProvider } from "../../src/domain/intervention-provider.js";
import { makeInterventionResponse } from "../../src/domain/intervention-actions.js";
import {
  InterventionActionKind,
  InterventionWindow,
  type InterventionRequest,
} from "../../src/domain/types.js";

class CountingProvider implements InterventionProvider {
  calls = 0;

  suggest(_request: InterventionRequest) {
    this.calls++;
    return makeInterventionResponse(InterventionActionKind.MicroSplit, {
      microSplit: {
        candidates: [{ actionText: "Start", completionStandard: "Started", doNotDo: "", isFiveMinuteStarter: true }],
      },
    });
  }
}

class ThrowingProvider implements InterventionProvider {
  suggest(_request: InterventionRequest): never {
    throw new Error("provider failed");
  }
}

function sampleRequest(window: InterventionWindow): InterventionRequest {
  return {
    schemaVersion: 1,
    window,
    telemetry: {
      minutesSinceLastCompletion: null,
      pauseOrDeferCountOnCurrentStep: 0,
      editsSinceLastCompletionOnCurrentStep: 0,
      recentCompletionCount: 0,
    },
    taskContext: {
      routeTitle: "Route",
      stepIndex: 1,
      stepCount: 1,
      actionText: "Action",
      completionStandard: "",
      doNotDo: "",
      fallbackAction: null,
      justCompletedActionText: null,
      captureRawText: null,
    },
  };
}

describe("InterventionProviderTests", () => {
  it("Disabled_ai_never_calls_provider", () => {
    const provider = new CountingProvider();
    const response = dispatchIntervention(
      false,
      InterventionWindow.ColdStart,
      sampleRequest(InterventionWindow.ColdStart),
      provider,
    );

    expect(provider.calls).toBe(0);
    expect(response.action).toBe(InterventionActionKind.Silent);
  });

  it("Silent_window_never_calls_provider", () => {
    const provider = new CountingProvider();
    const response = dispatchIntervention(
      true,
      InterventionWindow.Silent,
      sampleRequest(InterventionWindow.Silent),
      provider,
    );

    expect(provider.calls).toBe(0);
    expect(response.action).toBe(InterventionActionKind.Silent);
  });

  it("Enabled_matching_window_calls_provider_once", () => {
    const provider = new CountingProvider();
    const response = dispatchIntervention(
      true,
      InterventionWindow.ColdStart,
      sampleRequest(InterventionWindow.ColdStart),
      provider,
    );

    expect(provider.calls).toBe(1);
    expect(response.action).toBe(InterventionActionKind.MicroSplit);
  });

  it("Provider_exception_becomes_silent", () => {
    const response = dispatchIntervention(
      true,
      InterventionWindow.ColdStart,
      sampleRequest(InterventionWindow.ColdStart),
      new ThrowingProvider(),
    );

    expect(response.action).toBe(InterventionActionKind.Silent);
  });

  it("No_op_provider_returns_silent", () => {
    expect(new NoOpInterventionProvider().suggest(sampleRequest(InterventionWindow.Stall)).action).toBe(
      InterventionActionKind.Silent,
    );
  });
});