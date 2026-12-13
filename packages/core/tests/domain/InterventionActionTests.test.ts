import { describe, expect, it } from "vitest";
import { validateInterventionResponse, makeInterventionResponse, InterventionResponseSilent } from "../../src/domain/intervention-actions.js";
import {
  InterventionActionKind,
  InterventionWindow,
  UnblockScaffoldKind,
} from "../../src/domain/types.js";

describe("InterventionActionTests", () => {
  it("Valid_micro_split_on_cold_start_is_kept", () => {
    const candidate = makeInterventionResponse(InterventionActionKind.MicroSplit, {
      microSplit: {
        candidates: [
          {
            actionText: "List three files",
            completionStandard: "Three paths written",
            doNotDo: "No coding",
            isFiveMinuteStarter: true,
          },
          {
            actionText: "Note intent",
            completionStandard: "One sentence each",
            doNotDo: "No commit",
            isFiveMinuteStarter: false,
          },
        ],
      },
    });

    const validated = validateInterventionResponse(InterventionWindow.ColdStart, candidate);

    expect(validated.action).toBe(InterventionActionKind.MicroSplit);
    expect(validated.microSplit).not.toBeNull();
    expect(validated.microSplit!.candidates).toHaveLength(2);
  });

  it("Valid_unblock_on_stall_is_kept", () => {
    const candidate = makeInterventionResponse(InterventionActionKind.Unblock, {
      unblock: {
        scaffoldKind: UnblockScaffoldKind.Draft,
        title: "Outline",
        body: "Title:\n- ",
      },
    });

    const validated = validateInterventionResponse(InterventionWindow.Stall, candidate);

    expect(validated.action).toBe(InterventionActionKind.Unblock);
  });

  it("Valid_reinforce_on_closure_is_kept", () => {
    const candidate = makeInterventionResponse(InterventionActionKind.Reinforce, {
      reinforce: {
        completedActionSummary: "Submitted the PR description",
        progressDelta: "第 2 / 5 步",
      },
    });

    const validated = validateInterventionResponse(InterventionWindow.Closure, candidate);

    expect(validated.action).toBe(InterventionActionKind.Reinforce);
  });

  it("Wrong_window_or_shape_becomes_silent", () => {
    const four = makeInterventionResponse(InterventionActionKind.MicroSplit, {
      microSplit: {
        candidates: [
          { actionText: "a", completionStandard: "b", doNotDo: "", isFiveMinuteStarter: true },
          { actionText: "c", completionStandard: "d", doNotDo: "", isFiveMinuteStarter: false },
          { actionText: "e", completionStandard: "f", doNotDo: "", isFiveMinuteStarter: false },
          { actionText: "g", completionStandard: "h", doNotDo: "", isFiveMinuteStarter: false },
        ],
      },
    });

    expect(validateInterventionResponse(InterventionWindow.ColdStart, four).action).toBe(
      InterventionActionKind.Silent,
    );

    const unblockOnCold = makeInterventionResponse(InterventionActionKind.Unblock, {
      unblock: { scaffoldKind: UnblockScaffoldKind.Draft, title: "t", body: "body" },
    });
    expect(validateInterventionResponse(InterventionWindow.ColdStart, unblockOnCold).action).toBe(
      InterventionActionKind.Silent,
    );

    const silentWindow = makeInterventionResponse(InterventionActionKind.MicroSplit, {
      microSplit: {
        candidates: [{ actionText: "a", completionStandard: "b", doNotDo: "", isFiveMinuteStarter: true }],
      },
    });
    expect(validateInterventionResponse(InterventionWindow.Silent, silentWindow).action).toBe(
      InterventionActionKind.Silent,
    );
  });

  it("Validator_does_not_require_app_state", () => {
    const result = validateInterventionResponse(InterventionWindow.Silent, InterventionResponseSilent);
    expect(result.action).toBe(InterventionActionKind.Silent);
  });
});