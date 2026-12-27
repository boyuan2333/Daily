import { describe, expect, it } from "vitest";
import { BehavioralTelemetry } from "../../src/domain/behavioral-telemetry.js";
import {
  AppState,
  createBehavioralEvent,
  createHistoryEvent,
  createRoute,
  createStep,
} from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { BehavioralEventKind, HistoryEventKind } from "../../src/domain/types.js";
import { newId } from "../../src/domain/ids.js";
import {expectUnchangedAsideFromBehavioralEvents, makeRoute} from "./test-helpers.js";

describe("BehavioralTelemetryTests", () => {
  it("Recording_guide_step_shown_does_not_change_execution_state", () => {
    const step = createStep("Open the editor", "Editor visible", "Do not publish");
    const route = makeRoute("Write notes", step);
    const at = new Date("2026-12-11T10:00:00.000Z");
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);

    const next = StateTransitions.recordGuideStepShown(state, route.id, step.id, new Date("2026-12-11T10:01:00.000Z"));

    expectUnchangedAsideFromBehavioralEvents(state, next);
    const recorded = next.behavioralEvents[0]!;
    expect(next.behavioralEvents).toHaveLength(1);
    expect(recorded.kind).toBe(BehavioralEventKind.GuideStepShown);
    expect(recorded.stepId).toBe(step.id);
  });

  it("Recording_unfinished_edit_does_not_change_execution_or_history_kinds", () => {
    const step = createStep("Draft paragraph", "One paragraph", "Do not ship");
    const route = makeRoute("Essay", step);
    const at = new Date("2026-12-11T11:00:00.000Z");
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);

    const next = StateTransitions.recordUnfinishedStepEdited(
      state,
      route.id,
      step.id,
      new Date("2026-12-11T11:02:00.000Z"),
    );

    expect(state.execution.activeRouteId).toBe(next.execution.activeRouteId);
    expect(state.execution.currentStepId).toBe(next.execution.currentStepId);
    expect(Object.values(HistoryEventKind).filter((v) => typeof v === "string")).toHaveLength(5);
    expect(next.behavioralEvents.some((item) => item.kind === BehavioralEventKind.StepDeferred)).toBe(false);
  });

  it("Pure_functions_compute_minutes_edits_and_recent_completions", () => {
    const stepId = newId();
    const routeId = newId();
    const completedAt = new Date("2026-12-11T09:00:00.000Z");
    const now = new Date(completedAt.getTime() + 30 * 60_000);
    const history = [
      createHistoryEvent(HistoryEventKind.StepCompleted, routeId, stepId, "Done", completedAt),
      createHistoryEvent(
        HistoryEventKind.StepCompleted,
        routeId,
        newId(),
        "Earlier",
        new Date(completedAt.getTime() - 10 * 60_000),
      ),
    ];
    const events = [
      createBehavioralEvent(
        BehavioralEventKind.UnfinishedStepEdited,
        routeId,
        stepId,
        new Date(completedAt.getTime() + 5 * 60_000),
      ),
      createBehavioralEvent(
        BehavioralEventKind.UnfinishedStepEdited,
        routeId,
        stepId,
        new Date(completedAt.getTime() + 12 * 60_000),
      ),
    ];

    expect(BehavioralTelemetry.minutesSinceLastCompletion(history, now)).toBe(30);
    expect(BehavioralTelemetry.editsSinceLastCompletionOnStep(events, history, stepId)).toBe(2);
    expect(BehavioralTelemetry.recentCompletionCount(history, now, 60 * 60 * 1000)).toBe(2);
    expect(BehavioralTelemetry.minutesSinceLastCompletion([], now)).toBeNull();
  });

  it("Edits_count_before_any_completion_are_not_lost_to_NaN_floor", () => {
    const stepId = newId();
    const routeId = newId();
    const events = [
      createBehavioralEvent(
        BehavioralEventKind.UnfinishedStepEdited,
        routeId,
        stepId,
        new Date("2026-12-16T08:00:01.000Z"),
      ),
      createBehavioralEvent(
        BehavioralEventKind.UnfinishedStepEdited,
        routeId,
        stepId,
        new Date("2026-12-16T08:00:02.000Z"),
      ),
      createBehavioralEvent(
        BehavioralEventKind.UnfinishedStepEdited,
        routeId,
        stepId,
        new Date("2026-12-16T08:00:03.000Z"),
      ),
    ];

    expect(BehavioralTelemetry.editsSinceLastCompletionOnStep(events, [], stepId)).toBe(3);
  });
});