import { describe, expect, it } from "vitest";
import { makeRoute } from "./test-helpers.js";
import {
  AppState,
  createRoute,
  createStep,
  createTaskFlow,
  createTaskFlowStep,
} from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { RouteLifecycle } from "../../src/domain/types.js";

const startedAt = new Date("2026-09-21T08:00:00.000Z");

describe("TaskFlowTests", () => {
  it("Starting_a_task_flow_creates_one_instance_and_activates_it", () => {
    const flow = createTaskFlow("Morning routine", [
      createTaskFlowStep("Wash face", "Face is clean", "Do not rush"),
      createTaskFlowStep("Brush teeth", "Two minutes done", "Do not skip"),
    ]);
    const state = StateTransitions.addTaskFlow(AppState.create(), flow);

    const started = StateTransitions.startTaskFlow(state, flow.id, startedAt);

    const route = started.routes[0]!;
    expect(started.routes).toHaveLength(1);
    expect(route.title).toBe("Morning routine");
    expect(route.sourceTaskFlowId).toBe(flow.id);
    expect(route.lifecycle).toBe(RouteLifecycle.Active);
    expect(started.execution.activeRouteId).toBe(route.id);
    expect(route.steps.map((step) => step.action)).toEqual(["Wash face", "Brush teeth"]);
    expect(route.steps.map((step) => step.position)).toEqual([0, 1]);
    expect(started.taskFlows).toHaveLength(1);
  });

  it("Starting_a_flow_with_an_unfinished_instance_resumes_it_without_a_self_snapshot", () => {
    const flow = createTaskFlow("Morning routine", [createTaskFlowStep("Wash face", "Done", "Boundary")]);
    const started = StateTransitions.startTaskFlow(
      StateTransitions.addTaskFlow(AppState.create(), flow),
      flow.id,
      startedAt,
    );
    const routeId = started.routes[0]!.id;
    const elsewhere = StateTransitions.addRoute(
      started,
      makeRoute("Other", createStep("Other action", "Done", "Boundary")),
    );

    const restarted = StateTransitions.startTaskFlow(elsewhere, flow.id, new Date(startedAt.getTime() + 10 * 60_000));

    expect(restarted.routes.filter((item) => item.sourceTaskFlowId === flow.id)).toHaveLength(1);
    expect(restarted.execution.activeRouteId).toBe(routeId);
    expect(restarted.snapshots).toHaveLength(0);
  });

  it("Adding_an_edited_flow_never_rewrites_an_existing_instance", () => {
    const flow = createTaskFlow("Morning routine", [createTaskFlowStep("Wash face", "Done", "Boundary")]);
    const started = StateTransitions.startTaskFlow(
      StateTransitions.addTaskFlow(AppState.create(), flow),
      flow.id,
      startedAt,
    );
    const instanceSteps = started.routes[0]!.steps;
    const edited = createTaskFlow("Morning routine", [createTaskFlowStep("Different", "Done", "Boundary")]);

    const withEdited = StateTransitions.addTaskFlow(started, edited);

    expect(withEdited.routes[0]!.steps).toEqual(instanceSteps);
    expect(withEdited.taskFlows).toHaveLength(2);
  });

  it("Creating_a_flow_from_a_route_copies_its_steps_without_activating_anything", () => {
    const route = makeRoute(
      "Prepare the session", createStep("Check input", "Input checked", "Do not record yet"),
    );
    const state = AppState.create(route);

    const withFlow = StateTransitions.createTaskFlowFromRoute(state, route.id, "Prepare the session");

    expect(withFlow.taskFlows).toHaveLength(1);
    const flow = withFlow.taskFlows[0]!;
    expect(flow.title).toBe("Prepare the session");
    expect(flow.steps[0]!.action).toBe("Check input");
    expect(flow.steps[0]!.completionStandard).toBe("Input checked");
    expect(withFlow.routes.some((item) => item.sourceTaskFlowId === flow.id)).toBe(false);
    expect(withFlow.execution.activeRouteId).toBeNull();
  });

  it("A_task_flow_requires_a_title_and_at_least_one_step", () => {
    expect(() => createTaskFlow("  ", [createTaskFlowStep("A", "B", "C")])).toThrow();
    expect(() => createTaskFlow("Empty", [])).toThrow();
  });
});