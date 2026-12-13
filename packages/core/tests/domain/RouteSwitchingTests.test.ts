import { describe, expect, it } from "vitest";
import { makeRoute } from "./test-helpers.js";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { RouteLifecycle } from "../../src/domain/types.js";

describe("RouteSwitchingTests", () => {
  it("Planning_can_add_a_draft_route_without_activating_it", () => {
    const route = makeRoute("Prepared", createStep("Action", "Done", "Boundary"));

    const planned = StateTransitions.addRoute(AppState.create(), route);

    expect(planned.routes).toEqual([route]);
    expect(planned.route(route.id).lifecycle).toBe(RouteLifecycle.Draft);
    expect(planned.execution.activeRouteId).toBeNull();
    expect(planned.execution.currentStepId).toBeNull();
  });

  it("Default_route_selection_cannot_switch_away_from_an_active_route_without_an_anchor_time", () => {
    const oldRoute = makeRoute("Old", createStep("Old action", "Old done", "Old boundary"));
    const newRoute = makeRoute("New", createStep("New action", "New done", "New boundary"));
    const started = StateTransitions.selectActiveRoute(AppState.create(oldRoute, newRoute), oldRoute.id);

    expect(() => StateTransitions.selectActiveRoute(started, newRoute.id)).toThrow();
  });

  it("Capturing_without_an_active_route_does_not_create_or_activate_a_route", () => {
    const route = makeRoute("Draft", createStep("Action", "Done", "Boundary"));
    const state = AppState.create(route);

    const captured = StateTransitions.capture(state, "idea while idle", new Date("2026-07-25T12:00:00.000Z"));

    expect(captured.execution.activeRouteId).toBeNull();
    expect(captured.execution.currentStepId).toBeNull();
    expect(captured.route(route.id).lifecycle).toBe(RouteLifecycle.Draft);
    expect(captured.captures).toHaveLength(1);
  });

  it("Switching_routes_persists_the_old_route_anchor_before_new_route_activation", () => {
    const oldStep = createStep("Old action", "Old done", "Old boundary", "Old fallback");
    const oldRoute = makeRoute("Old", oldStep);
    const newRoute = makeRoute("New", createStep("New action", "New done", "New boundary"));
    const started = StateTransitions.selectActiveRoute(AppState.create(oldRoute, newRoute), oldRoute.id);
    const switchedAt = new Date("2026-07-25T12:00:00.000Z");

    const switched = StateTransitions.selectActiveRouteAt(started, newRoute.id, switchedAt);

    const snapshot = switched.snapshots[0]!;
    expect(switched.snapshots).toHaveLength(1);
    expect(snapshot.routeId).toBe(oldRoute.id);
    expect(snapshot.stepId).toBe(oldStep.id);
    expect(switched.route(oldRoute.id).lifecycle).toBe(RouteLifecycle.Paused);
    expect(switched.route(newRoute.id).lifecycle).toBe(RouteLifecycle.Active);
    expect(switched.execution.currentStepId).toBe(newRoute.steps[0]!.id);
  });

  it("A_route_without_an_unfinished_step_cannot_become_active", () => {
    const completedStep = { ...createStep("Action", "Done", "Boundary"), isCompleted: true };
    const completed = {
      ...makeRoute("Completed", completedStep),
      lifecycle: RouteLifecycle.Completed,
    };

    expect(() => StateTransitions.selectActiveRoute(AppState.create(completed), completed.id)).toThrow();
  });
});