import { describe, expect, it } from "vitest";
import { makeRoute } from "./test-helpers.js";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { ExecutionMode } from "../../src/domain/types.js";

describe("StuckStateTests", () => {
  it("A_step_without_a_fallback_accepts_one_block_sentence_and_saves_the_anchor", () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const pausedAt = new Date("2026-07-25T12:00:00.000Z");

    const blocked = StateTransitions.recordBlockAndPause(state, "I cannot find the file", pausedAt);

    const snapshot = blocked.snapshots[0]!;
    expect(blocked.snapshots).toHaveLength(1);
    expect(snapshot.note).toBe("I cannot find the file");
    expect(state.execution.activeRouteId).toBe(blocked.execution.activeRouteId);
    expect(blocked.execution.currentStepId).toBe(step.id);
    expect(blocked.execution.mode).toBe(ExecutionMode.Blocked);
  });

  it("Returning_from_a_blocked_state_restores_the_same_normal_action", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const started = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const blocked = StateTransitions.recordBlockAndPause(
      started,
      "I cannot find the file",
      new Date("2026-07-25T12:00:00.000Z"),
    );

    const returned = StateTransitions.returnFromBlocked(blocked);

    expect(returned.execution.mode).toBe(ExecutionMode.Normal);
    expect(returned.execution.currentStepId).toBe(started.execution.currentStepId);
    expect(returned.route(route.id).steps[0]!.isCompleted).toBe(false);
  });

  it("A_block_description_cannot_contain_multiple_sentences_or_lines", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const timestamp = new Date("2026-07-25T12:00:00.000Z");

    expect(() => StateTransitions.recordBlockAndPause(state, "First. Second.", timestamp)).toThrow();
    expect(() => StateTransitions.recordBlockAndPause(state, "First line\nSecond line", timestamp)).toThrow();
  });
});