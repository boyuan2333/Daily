import { describe, expect, it } from "vitest";
import { AppState, createExecutionState, createProject, createRoute, createStep } from "../../src/domain/models.js";
import { newId } from "../../src/domain/ids.js";
import { RouteLifecycle, type CaptureEntry, type Route } from "../../src/domain/types.js";
import { InboxFilter, InboxPresentation } from "../../src/presentation/inbox-presentation.js";
import { RouteListPresentation } from "../../src/presentation/route-list-presentation.js";
import { makeRoute } from "../domain/test-helpers.js";

function withLifecycle(route: Route, lifecycle: RouteLifecycle): Route {
  return { ...route, lifecycle };
}

describe("RouteListPresentationTests", () => {
  it("Route_list_groups_visible_routes_by_lifecycle_and_excludes_archived_routes", () => {
    const currentStep = createStep("Current action", "Current done", "Current boundary");
    const pausedStep = createStep("Paused action", "Paused done", "Paused boundary");
    const draftStep = createStep("Draft action", "Draft done", "Draft boundary");
    const completedStep = { ...createStep("Completed action", "Completed done", "Completed boundary"), isCompleted: true };

    const current = withLifecycle(makeRoute("Current route", currentStep), RouteLifecycle.Active);
    const paused = withLifecycle(makeRoute("Paused route", pausedStep), RouteLifecycle.Paused);
    const draft = makeRoute("Draft route", draftStep);
    const completed = withLifecycle(makeRoute("Completed route", completedStep), RouteLifecycle.Completed);
    const archived = withLifecycle(
      makeRoute("Archived route", createStep("Archived action", "Done", "Boundary")),
      RouteLifecycle.Archived,
    );
    const state = AppState.restore({
      routes: [current, paused, draft, completed, archived],
      execution: createExecutionState(current.id, currentStep.id),
      snapshots: [],
      captures: [],
    });

    const sections = RouteListPresentation.groupByStatus(state);

    expect(sections.map((section) => section.title)).toEqual(["Current", "Paused", "Draft", "Completed"]);
    expect(sections[0]!.routes).toHaveLength(1);
    expect(sections[0]!.routes[0]!.title).toBe("Current route");
    expect(sections[1]!.routes[0]!.title).toBe("Paused route");
    expect(sections[2]!.routes[0]!.title).toBe("Draft route");
    expect(sections[3]!.routes[0]!.title).toBe("Completed route");
    expect(sections.flatMap((section) => section.routes).some((route) => route.id === archived.id)).toBe(false);
  });

  it("Route_list_orders_paused_routes_by_newest_valid_return_anchor", () => {
    const olderStep = createStep("Older action", "Done", "Boundary");
    const newerStep = createStep("Newer action", "Done", "Boundary");
    const older = withLifecycle(makeRoute("Older paused", olderStep), RouteLifecycle.Paused);
    const newer = withLifecycle(makeRoute("Newer paused", newerStep), RouteLifecycle.Paused);
    const state = AppState.restore({
      routes: [older, newer],
      execution: createExecutionState(),
      snapshots: [
        {
          id: newId(),
          routeId: older.id,
          stepId: olderStep.id,
          currentAction: olderStep.action,
          completionStandard: olderStep.completionStandard,
          doNotDo: olderStep.doNotDo,
          fallbackAction: olderStep.fallbackAction,
          pausedAt: new Date("2026-09-03T08:00:00.000Z"),
          note: "older",
        },
        {
          id: newId(),
          routeId: newer.id,
          stepId: newerStep.id,
          currentAction: newerStep.action,
          completionStandard: newerStep.completionStandard,
          doNotDo: newerStep.doNotDo,
          fallbackAction: newerStep.fallbackAction,
          pausedAt: new Date("2026-09-04T08:00:00.000Z"),
          note: "newer",
        },
      ],
      captures: [],
    });

    const pausedSection = RouteListPresentation.groupByStatus(state).find((section) => section.title === "Paused")!;

    expect(pausedSection.routes.map((route) => route.title)).toEqual(["Newer paused", "Older paused"]);
  });

  it("Route_list_item_uses_the_paused_anchor_and_reports_progress_and_read_only_context", () => {
    const completed = { ...createStep("Already done", "Done", "Boundary"), isCompleted: true };
    const current = createStep("Resume this action", "Ship the small change", "Do not redesign", "Try the prepared fallback");
    const route = withLifecycle(makeRoute("Paused route", completed, current), RouteLifecycle.Paused);
    const pausedAt = new Date("2026-09-04T08:30:00.000Z");
    const state = AppState.restore({
      routes: [route],
      execution: createExecutionState(),
      snapshots: [
        {
          id: newId(),
          routeId: route.id,
          stepId: current.id,
          currentAction: current.action,
          completionStandard: current.completionStandard,
          doNotDo: current.doNotDo,
          fallbackAction: current.fallbackAction,
          pausedAt,
          note: "Waiting for review",
        },
      ],
      captures: [],
    });

    const item = RouteListPresentation.describe(state, route);

    expect(item.nextAction).toBe("Resume this action");
    expect(item.progressText).toBe("1/2");
    expect(item.pausedAt).toEqual(pausedAt);
    expect(item.completionStandard).toBe("Ship the small change");
    expect(item.doNotDo).toBe("Do not redesign");
    expect(item.pauseNote).toBe("Waiting for review");
    expect(item.fallbackAction).toBe("Try the prepared fallback");
  });

  it("Normal_planning_lists_exclude_archived_content", () => {
    const visibleRoute = makeRoute("Visible route", createStep("Action", "Done", "Boundary"));
    const archivedRoute = withLifecycle(
      makeRoute("Archived route", createStep("Action", "Done", "Boundary")),
      RouteLifecycle.Archived,
    );
    const captureVisible: CaptureEntry = {
      id: newId(),
      rawText: "visible idea",
      capturedAt: new Date(),
      isArchived: false,
      organizedText: null,
    };
    const captureArchived: CaptureEntry = {
      id: newId(),
      rawText: "archived idea",
      capturedAt: new Date(Date.now() - 60_000),
      isArchived: true,
      organizedText: "archived organized",
    };
    const state = AppState.restore({
      routes: [visibleRoute, archivedRoute],
      execution: createExecutionState(),
      snapshots: [],
      captures: [captureVisible, captureArchived],
    });

    const listedRoutes = [
      ...RouteListPresentation.groupByStatus(state).flatMap((section) => section.routes),
      ...RouteListPresentation.groupByProject(state).flatMap((section) => section.routes),
    ];
    const listedCaptures = InboxPresentation.filter(state.captures, InboxFilter.All, null);

    expect(listedRoutes.some((route) => route.id === visibleRoute.id)).toBe(true);
    expect(listedRoutes.some((route) => route.id === archivedRoute.id)).toBe(false);
    expect(listedCaptures.some((capture) => capture.id === captureVisible.id)).toBe(true);
    expect(listedCaptures.some((capture) => capture.isArchived)).toBe(false);
  });

  it("Ui006_route_search_matches_title_and_retained_next_action", () => {
    const route = makeRoute(
      "Quarterly report",
      createStep("Collect source numbers", "The workbook is complete", "Do not format yet"),
    );
    const state = AppState.restore({
      routes: [route],
      execution: createExecutionState(),
      snapshots: [
        {
          id: newId(),
          routeId: route.id,
          stepId: route.steps[0]!.id,
          currentAction: "Collect source numbers",
          completionStandard: "The workbook is complete",
          doNotDo: "Do not format yet",
          fallbackAction: null,
          pausedAt: new Date(),
          note: "paused",
        },
      ],
      captures: [],
    });

    expect(RouteListPresentation.search(state, "quarterly").some((r) => r.id === route.id)).toBe(true);
    expect(RouteListPresentation.search(state, "source numbers").some((r) => r.id === route.id)).toBe(true);
    expect(RouteListPresentation.search(state, "project-a")).toHaveLength(0);
  });

  it("Project_grouping_orders_projects_by_name_and_keeps_unassigned_last", () => {
    const alpha = createProject("Alpha");
    const beta = createProject("Beta");
    const alphaRoute = createRoute("Alpha route", alpha.id, [createStep("A", "Done", "Boundary")]);
    const betaRoute = createRoute("Beta route", beta.id, [createStep("B", "Done", "Boundary")]);
    const loose = makeRoute("Loose route", createStep("C", "Done", "Boundary"));
    const state = AppState.restore({
      routes: [alphaRoute, betaRoute, loose],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
      projects: [beta, alpha],
    });

    const sections = RouteListPresentation.groupByProject(state);

    expect(sections.map((section) => section.title)).toEqual(["Alpha", "Beta", RouteListPresentation.UnassignedSectionTitle]);
    expect(sections[2]!.routes).toHaveLength(1);
    expect(sections[2]!.routes[0]!.title).toBe("Loose route");
  });

  it("Project_grouping_orders_routes_inside_a_group_by_lifecycle", () => {
    const project = createProject("Project A");
    const active = withLifecycle(
      createRoute("Active", project.id, [createStep("A", "Done", "Boundary")]),
      RouteLifecycle.Active,
    );
    const paused = withLifecycle(
      createRoute("Paused", project.id, [createStep("B", "Done", "Boundary")]),
      RouteLifecycle.Paused,
    );
    const draft = createRoute("Draft", project.id, [createStep("C", "Done", "Boundary")]);
    const state = AppState.restore({
      routes: [draft, paused, active],
      execution: createExecutionState(active.id, active.steps[0]!.id),
      snapshots: [],
      captures: [],
      projects: [project],
    });

    const section = RouteListPresentation.groupByProject(state);

    expect(section).toHaveLength(1);
    expect(section[0]!.routes.map((route) => route.title)).toEqual(["Active", "Paused", "Draft"]);
  });

  it("Route_search_matches_the_project_name", () => {
    const project = createProject("Graduation recording");
    const route = createRoute("Prepare the session", project.id, [
      createStep("Check input", "Input checked", "Do not record yet"),
    ]);
    const state = AppState.restore({
      routes: [route],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
      projects: [project],
    });

    expect(RouteListPresentation.search(state, "graduation").some((r) => r.id === route.id)).toBe(true);
    expect(RouteListPresentation.search(state, "unrelated")).toHaveLength(0);
  });

  it("Project_grouping_omits_projects_without_visible_routes_without_deleting_them", () => {
    const empty = createProject("Empty");
    const used = createProject("Used");
    const route = createRoute("Route", used.id, [createStep("A", "Done", "Boundary")]);
    const state = AppState.restore({
      routes: [route],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
      projects: [empty, used],
    });

    const sections = RouteListPresentation.groupByProject(state);

    expect(sections.map((section) => section.title)).toEqual(["Used"]);
    expect(state.projects).toHaveLength(2);
  });
});