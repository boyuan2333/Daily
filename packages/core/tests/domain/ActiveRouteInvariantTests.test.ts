import { describe, expect, it } from "vitest";
import { makeRoute } from "./test-helpers.js";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { RouteLifecycle } from "../../src/domain/types.js";

describe("ActiveRouteInvariantTests", () => {
  it("Selecting_a_route_makes_it_the_only_active_route", () => {
    const routeA = makeRoute("Route A", createStep("Action A", "Done A", "Boundary A"));
    const routeB = makeRoute("Route B", createStep("Action B", "Done B", "Boundary B"));
    const state = AppState.create(routeA, routeB);

    const selected = StateTransitions.selectActiveRoute(state, routeB.id);

    expect(selected.execution.activeRouteId).toBe(routeB.id);
    expect(selected.execution.currentStepId).toBe(routeB.steps[0]!.id);
    expect(selected.route(routeB.id).lifecycle).toBe(RouteLifecycle.Active);
    expect(selected.route(routeA.id).lifecycle).not.toBe(RouteLifecycle.Active);
    selected.validateInvariants();
  });
});