import { describe, expect, it } from "vitest";
import { makeRoute } from "./test-helpers.js";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { RouteLifecycle } from "../../src/domain/types.js";

describe("PlanningTransitionTests", () => {
  it("Planning_update_cannot_remove_the_step_referenced_by_the_newest_valid_snapshot", () => {
    const protectedStep = createStep("Protected", "Done", "Boundary");
    const route = makeRoute("Route", protectedStep, createStep("Later", "Done", "Boundary"));
    const active = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const paused = StateTransitions.pause(active, new Date());

    expect(() =>
      StateTransitions.updateRoute(
        paused,
        route.id,
        "Changed title",
        paused.route(route.id).steps.filter((step) => step.id !== protectedStep.id),
      ),
    ).toThrow();
  });

  it("Planning_update_preserves_ordered_steps_and_route_lifecycle", () => {
    const route = makeRoute("Route", createStep("First", "Done", "Boundary"));
    const second = createStep("Second", "Done", "Boundary");
    const state = AppState.create(route);

    const updated = StateTransitions.updateRoute(state, route.id, "Edited", [second, route.steps[0]!]);

    expect(updated.route(route.id).title).toBe("Edited");
    expect(updated.route(route.id).steps.map((step) => step.action)).toEqual(["Second", "First"]);
    expect(updated.route(route.id).steps.map((step) => step.position)).toEqual([0, 1]);
    expect(updated.route(route.id).lifecycle).toBe(RouteLifecycle.Draft);
  });

  it("Planning_can_archive_a_non_active_route_and_a_capture_without_deleting_them", () => {
    const route = makeRoute("Draft", createStep("Action", "Done", "Boundary"));
    const captured = StateTransitions.capture(AppState.create(route), "idea", new Date());

    const archived = StateTransitions.archiveCapture(
      StateTransitions.archiveRoute(captured, route.id),
      captured.captures[0]!.id,
    );

    expect(archived.route(route.id).lifecycle).toBe(RouteLifecycle.Archived);
    expect(archived.captures[0]!.isArchived).toBe(true);
    expect(archived.routes).toHaveLength(1);
    expect(archived.captures).toHaveLength(1);
  });

  it("Converting_a_capture_creates_a_draft_and_archives_only_the_source_capture", () => {
    const captured = StateTransitions.capture(AppState.create(), "raw idea", new Date());
    const route = makeRoute("Idea route", createStep("raw idea", "Done", "Boundary"));

    const converted = StateTransitions.convertCaptureToRoute(captured, captured.captures[0]!.id, route);

    expect(converted.routes).toEqual([route]);
    expect(converted.captures[0]!.isArchived).toBe(true);
    expect(converted.execution.activeRouteId).toBeNull();
  });

  it("Starting_a_fallback_requires_a_normal_execution_mode", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary", "Fallback"));
    const blocked = StateTransitions.recordBlockAndPause(
      StateTransitions.selectActiveRoute(AppState.create(route), route.id),
      "I cannot find the file",
      new Date(),
    );

    expect(() => StateTransitions.startFallback(blocked)).toThrow();
  });
});