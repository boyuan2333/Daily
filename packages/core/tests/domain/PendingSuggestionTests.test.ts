import { describe, expect, it } from "vitest";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { PendingSuggestionKind, PendingSuggestionStatus } from "../../src/domain/types.js";
import {expectExecutionEqual, makeRoute} from "./test-helpers.js";

describe("PendingSuggestionTests", () => {
  it("Create_and_strike_leave_execution_unchanged", () => {
    const step = createStep("Write intro", "Intro exists", "No publish");
    const route = makeRoute("Article", step);
    const at = new Date("2026-12-11T13:00:00.000Z");
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);

    const withSuggestion = StateTransitions.createPendingSuggestion(
      state,
      route.id,
      step.id,
      PendingSuggestionKind.MicroSplit,
      '{"candidates":[]}',
      at,
    );
    const struck = StateTransitions.strikePendingSuggestion(
      withSuggestion,
      withSuggestion.pendingSuggestions[0]!.id,
    );

    expectExecutionEqual(state.execution, withSuggestion.execution);
    expectExecutionEqual(state.execution, struck.execution);
    expect(struck.pendingSuggestions[0]!.status).toBe(PendingSuggestionStatus.Struck);
    expect(struck.captures).toEqual(state.captures);
  });

  it("Adopt_inserts_unfinished_steps_without_changing_execution_state", () => {
    const current = createStep("Current action", "Done", "Boundary");
    const later = createStep("Later", "Done", "Boundary");
    const route = makeRoute("Route", current, later);
    const at = new Date("2026-12-11T14:00:00.000Z");
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
    const withSuggestion = StateTransitions.createPendingSuggestion(
      state,
      route.id,
      current.id,
      PendingSuggestionKind.MicroSplit,
      "{}",
      at,
    );
    const inserted = createStep("Five-minute start", "Listed", "No deep work");

    const adopted = StateTransitions.adoptMicroSplitSuggestion(
      withSuggestion,
      withSuggestion.pendingSuggestions[0]!.id,
      [inserted],
    );

    expect(adopted.execution.activeRouteId).toBe(state.execution.activeRouteId);
    expect(adopted.execution.currentStepId).toBe(current.id);
    expect(adopted.route(route.id).steps.some((step) => step.id === inserted.id && !step.isCompleted)).toBe(true);
    expect(adopted.pendingSuggestions[0]!.status).toBe(PendingSuggestionStatus.Adopted);
  });

  it("Adopt_that_would_drop_current_step_is_rejected", () => {
    const current = createStep("Keep me", "Done", "Boundary");
    const route = makeRoute("Route", current);
    const at = new Date("2026-12-11T15:00:00.000Z");
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
    const withSuggestion = StateTransitions.createPendingSuggestion(
      state,
      route.id,
      current.id,
      PendingSuggestionKind.MicroSplit,
      "{}",
      at,
    );

    expect(() =>
      StateTransitions.updateRoute(withSuggestion, route.id, route.title, [
        createStep("Replacement only", "Done", "Boundary"),
      ]),
    ).toThrow();
  });
});