import { describe, expect, it } from "vitest";
import { AppState, createExecutionState, createStep } from "../../src/domain/models.js";
import { newId } from "../../src/domain/ids.js";
import { HistoryEventKind, RouteLifecycle } from "../../src/domain/types.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { ReviewPresentation } from "../../src/presentation/review-presentation.js";
import { makeRoute } from "../domain/test-helpers.js";

const base = new Date("2026-09-21T08:00:00.000Z");

describe("ReviewTimelineTests", () => {
  it("Timeline_lists_recorded_facts_newest_first", () => {
    const route = makeRoute("Prepare the session", createStep("Check input", "Done", "Boundary"));
    const started = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, base);
    const paused = StateTransitions.pause(started, new Date(base.getTime() + 5 * 60_000), "note");

    const timeline = ReviewPresentation.timeline(paused);

    expect(timeline.map((entry) => entry.kind)).toEqual([HistoryEventKind.Paused, HistoryEventKind.RouteStarted]);
    expect(timeline[0]!.occurredAt).toEqual(new Date(base.getTime() + 5 * 60_000));
    expect(timeline[0]!.summary).toBe("Prepare the session");
  });

  it("Timeline_is_empty_without_recorded_history", () => {
    expect(ReviewPresentation.timeline(AppState.create())).toHaveLength(0);
  });

  it("Timeline_never_derives_facts_from_snapshots_or_step_state", () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = { ...makeRoute("Route", step), lifecycle: RouteLifecycle.Paused };
    const state = AppState.restore({
      routes: [route],
      execution: createExecutionState(),
      snapshots: [
        {
          id: newId(),
          routeId: route.id,
          stepId: step.id,
          currentAction: step.action,
          completionStandard: step.completionStandard,
          doNotDo: step.doNotDo,
          fallbackAction: step.fallbackAction,
          pausedAt: base,
          note: "paused earlier",
        },
      ],
      captures: [],
    });

    expect(ReviewPresentation.timeline(state)).toHaveLength(0);
  });
});