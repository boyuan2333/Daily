import { describe, expect, it } from "vitest";
import { AppState, createProject, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { RouteLifecycle } from "../../src/domain/types.js";
import { newId } from "../../src/domain/ids.js";
import {expectExecutionEqual, makeRoute} from "./test-helpers.js";

describe("ProjectOrganizationTests", () => {
  it("Assigning_a_project_creates_it_once_and_reuses_it_by_name", () => {
    const first = makeRoute("First", createStep("Action", "Done", "Boundary"));
    const second = makeRoute("Second", createStep("Action", "Done", "Boundary"));
    let state = AppState.create(first, second);

    state = StateTransitions.setRouteProject(state, first.id, "Graduation recording");
    state = StateTransitions.setRouteProject(state, second.id, "graduation RECORDING");

    expect(state.projects).toHaveLength(1);
    const project = state.projects[0]!;
    expect(project.name).toBe("Graduation recording");
    expect(state.route(first.id).projectId).toBe(project.id);
    expect(state.route(second.id).projectId).toBe(project.id);
  });

  it("Assigning_an_empty_project_name_unassigns_without_deleting_the_project", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const assigned = StateTransitions.setRouteProject(AppState.create(route), route.id, "Project A");

    const cleared = StateTransitions.setRouteProject(assigned, route.id, "   ");

    expect(cleared.route(route.id).projectId).toBeNull();
    expect(cleared.projects).toHaveLength(1);
  });

  it("Assigning_a_project_never_changes_execution_state_steps_or_snapshots", () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const active = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const paused = StateTransitions.pause(active, new Date("2026-09-21T08:00:00.000Z"), "note");

    const assigned = StateTransitions.setRouteProject(paused, route.id, "Project A");

    expectExecutionEqual(paused.execution, assigned.execution);
    expect(assigned.snapshots).toEqual(paused.snapshots);
    expect(assigned.captures).toEqual(paused.captures);
    expect(assigned.route(route.id).steps).toEqual(paused.route(route.id).steps);
    expect(assigned.route(route.id).lifecycle).toBe(paused.route(route.id).lifecycle);
  });

  it("A_route_cannot_reference_a_project_that_does_not_exist", () => {
    const orphan = { ...makeRoute("Orphan", createStep("Action", "Done", "Boundary")), projectId: newId() };

    expect(() => AppState.create(orphan)).toThrow();
  });

  it("A_new_route_can_be_created_directly_inside_a_project", () => {
    const project = createProject("Project A");
    const route = createRoute("Route", project.id, [createStep("Action", "Done", "Boundary")]);

    expect(route.projectId).toBe(project.id);
    expect(route.lifecycle).toBe(RouteLifecycle.Draft);
    expect(route.steps[0]!.position).toBe(0);
  });
});