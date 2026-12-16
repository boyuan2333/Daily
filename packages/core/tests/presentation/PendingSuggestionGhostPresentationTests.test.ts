import { describe, expect, it } from "vitest";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import {
  PendingSuggestionKind,
  PendingSuggestionStatus,
  UnblockScaffoldKind,
} from "../../src/domain/types.js";
import { PendingSuggestionGhostPresentation } from "../../src/presentation/pending-suggestion-ghost-presentation.js";
import { expectExecutionEqual, makeRoute } from "../domain/test-helpers.js";

describe("PendingSuggestionGhostPresentationTests", () => {
  it("hides_surface_when_ai_is_off_even_if_pending_suggestions_exist", () => {
    const step = createStep("Draft", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const at = new Date("2026-12-12T02:00:00.000Z");
    const state = StateTransitions.createPendingSuggestion(
      AppState.create(route),
      route.id,
      step.id,
      PendingSuggestionKind.MicroSplit,
      "{}",
      at,
    );

    expect(state.aiInterventionEnabled).toBe(false);
    const surface = PendingSuggestionGhostPresentation.forRoute(state, route.id);

    expect(surface.isVisible).toBe(false);
    expect(surface.items).toHaveLength(0);
  });

  it("lists_pending_ghosts_without_mutating_execution_or_steps", () => {
    const step = createStep("Write intro", "Intro exists", "No publish");
    const route = makeRoute("Article", step);
    const at = new Date("2026-12-12T01:00:00.000Z");
    let state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
    const payload = JSON.stringify({
      candidates: [
        {
          actionText: "List files",
          completionStandard: "Three paths",
          doNotDo: "No coding",
          isFiveMinuteStarter: true,
        },
      ],
    });
    state = StateTransitions.createPendingSuggestion(
      state,
      route.id,
      step.id,
      PendingSuggestionKind.MicroSplit,
      payload,
      at,
    );
    state = StateTransitions.setAiInterventionEnabled(state, true);
    const beforeExecution = state.execution;
    const beforeRoutes = state.routes;
    const beforeStatuses = state.pendingSuggestions.map((s) => s.status);

    const surface = PendingSuggestionGhostPresentation.forRoute(state, route.id);

    expect(surface.isVisible).toBe(true);
    expect(surface.items).toHaveLength(1);
    const item = surface.items[0]!;
    expect(item.kind).toBe(PendingSuggestionKind.MicroSplit);
    expect(item.suggestionId).toBe(state.pendingSuggestions[0]!.id);
    expect(item.summary).toContain("List files");
    expect(item.canAdopt).toBe(true);
    expectExecutionEqual(beforeExecution, state.execution);
    expect(state.routes).toEqual(beforeRoutes);
    expect(state.pendingSuggestions.map((s) => s.status)).toEqual(beforeStatuses);
  });

  it("only_micro_split_can_adopt_unblock_is_strike_only", () => {
    const step = createStep("Stuck action", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const at = new Date("2026-12-12T04:00:00.000Z");
    let state = StateTransitions.createPendingSuggestion(
      AppState.create(route),
      route.id,
      step.id,
      PendingSuggestionKind.Unblock,
      JSON.stringify({
        scaffoldKind: UnblockScaffoldKind.Draft,
        title: "Write one sentence",
        body: "Name the block",
      }),
      at,
    );
    state = StateTransitions.setAiInterventionEnabled(state, true);

    const surface = PendingSuggestionGhostPresentation.forRoute(state, route.id);
    expect(surface.isVisible).toBe(true);
    expect(surface.items[0]!.canAdopt).toBe(false);
    expect(surface.items[0]!.summary).toBe("Write one sentence");

    expect(() =>
      PendingSuggestionGhostPresentation.stepsToAdopt(state.pendingSuggestions[0]!),
    ).toThrow(/micro-split/i);
  });

  it("builds_adopt_steps_from_micro_split_payload_without_touching_state", () => {
    const step = createStep("Keep", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const at = new Date("2026-12-12T03:00:00.000Z");
    const payload = JSON.stringify({
      candidates: [
        {
          actionText: "Five-minute start",
          completionStandard: "Listed",
          doNotDo: "No deep work",
          isFiveMinuteStarter: true,
        },
        {
          actionText: "Next slice",
          completionStandard: "Cut",
          doNotDo: "No merge",
          isFiveMinuteStarter: false,
        },
      ],
    });
    const state = StateTransitions.setAiInterventionEnabled(
      StateTransitions.createPendingSuggestion(
        AppState.create(route),
        route.id,
        step.id,
        PendingSuggestionKind.MicroSplit,
        payload,
        at,
      ),
      true,
    );
    const suggestion = state.pendingSuggestions[0]!;
    const before = state;

    const steps = PendingSuggestionGhostPresentation.stepsToAdopt(suggestion);

    expect(steps).toHaveLength(2);
    expect(steps.map((s) => s.action)).toEqual(["Five-minute start", "Next slice"]);
    expect(steps.every((s) => !s.isCompleted)).toBe(true);
    expect(state).toBe(before);
    expect(suggestion.status).toBe(PendingSuggestionStatus.Pending);
    expect(state.route(route.id).steps).toHaveLength(route.steps.length);
  });

  it("adopt_inserts_all_candidates_after_anchor_and_keeps_current_step", () => {
    const current = createStep("Current action", "Done", "Boundary");
    const later = createStep("Later", "Done", "Boundary");
    const route = createRoute("Route", current, later);
    const at = new Date("2026-12-12T05:00:00.000Z");
    let state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
    const payload = JSON.stringify({
      candidates: [
        {
          actionText: "Slice A",
          completionStandard: "A done",
          doNotDo: "No skip",
          isFiveMinuteStarter: true,
        },
        {
          actionText: "Slice B",
          completionStandard: "B done",
          doNotDo: "No skip",
          isFiveMinuteStarter: false,
        },
      ],
    });
    state = StateTransitions.createPendingSuggestion(
      state,
      route.id,
      current.id,
      PendingSuggestionKind.MicroSplit,
      payload,
      at,
    );
    state = StateTransitions.setAiInterventionEnabled(state, true);
    const suggestion = state.pendingSuggestions[0]!;
    const steps = PendingSuggestionGhostPresentation.stepsToAdopt(suggestion);

    const adopted = StateTransitions.adoptMicroSplitSuggestion(state, suggestion.id, steps);

    expect(adopted.execution.currentStepId).toBe(current.id);
    expect(adopted.execution.activeRouteId).toBe(route.id);
    const actions = adopted.route(route.id).steps.map((s) => s.action);
    expect(actions).toEqual(["Current action", "Slice A", "Slice B", "Later"]);
    expect(adopted.route(route.id).steps.filter((s) => s.action.startsWith("Slice")).every((s) => !s.isCompleted)).toBe(
      true,
    );
    expect(adopted.pendingSuggestions[0]!.status).toBe(PendingSuggestionStatus.Adopted);
  });

  it("strike_leaves_execution_unchanged_so_current_step_can_still_complete", () => {
    const step = createStep("Finish me", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const at = new Date("2026-12-12T06:00:00.000Z");
    let state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
    state = StateTransitions.createPendingSuggestion(
      state,
      route.id,
      step.id,
      PendingSuggestionKind.Unblock,
      JSON.stringify({
        scaffoldKind: UnblockScaffoldKind.Draft,
        title: "Breathe",
        body: "One line",
      }),
      at,
    );
    state = StateTransitions.setAiInterventionEnabled(state, true);
    const suggestionId = state.pendingSuggestions[0]!.id;

    const struck = StateTransitions.strikePendingSuggestion(state, suggestionId);
    expectExecutionEqual(state.execution, struck.execution);

    const completed = StateTransitions.completeCurrentStep(struck, new Date("2026-12-12T06:05:00.000Z"));
    expect(completed.route(route.id).steps[0]!.isCompleted).toBe(true);
  });
});
