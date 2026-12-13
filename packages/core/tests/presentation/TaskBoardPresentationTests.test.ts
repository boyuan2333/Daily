import { describe, expect, it } from "vitest";
import { AppState, createExecutionState, createStep } from "../../src/domain/models.js";
import { newId } from "../../src/domain/ids.js";
import { RouteLifecycle } from "../../src/domain/types.js";
import { TaskBoardPresentation, type TaskProjection } from "../../src/presentation/task-board-presentation.js";
import { makeRoute } from "../domain/test-helpers.js";

describe("TaskBoardPresentationTests", () => {
  it("Tasks_exclude_completed_steps_and_archived_routes", () => {
    const draft = makeRoute("Draft route", createStep("First", "Done", "Boundary"));
    const completed = makeRoute(
      "Completed route",
      { ...createStep("Done already", "Done", "Boundary"), isCompleted: true },
    );
    const archived = {
      ...makeRoute("Archived route", createStep("Hidden", "Done", "Boundary")),
      lifecycle: RouteLifecycle.Archived,
    };
    const state = AppState.restore({
      routes: [draft, completed, archived],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
    });

    const tasks = TaskBoardPresentation.tasks(state);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]!.action).toBe("First");
    expect(tasks[0]!.routeTitle).toBe("Draft route");
  });

  it("Tasks_report_steps_without_a_completion_standard_as_not_ready", () => {
    const ready = makeRoute("Ready", createStep("Prepared", "Done", "Boundary"));
    const notReady = makeRoute("Not ready", createStep("Rough idea", "", ""));
    const state = AppState.restore({
      routes: [ready, notReady],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
    });

    const tasks = TaskBoardPresentation.tasks(state);

    expect(tasks.find((task) => task.routeTitle === "Ready")!.isReady).toBe(true);
    expect(tasks.find((task) => task.routeTitle === "Not ready")!.isReady).toBe(false);
  });

  it("Tasks_follow_route_title_then_step_order", () => {
    const beta = makeRoute(
      "Beta",
      createStep("B1", "Done", "Boundary"),
      createStep("B2", "Done", "Boundary"),
    );
    const alpha = makeRoute("Alpha", createStep("A1", "Done", "Boundary"));
    const state = AppState.restore({
      routes: [beta, alpha],
      execution: createExecutionState(),
      snapshots: [],
      captures: [],
    });

    const tasks = TaskBoardPresentation.tasks(state);

    expect(tasks.map((task) => task.action)).toEqual(["A1", "B1", "B2"]);
  });

  it("Calendar_buckets_sort_dated_tasks_ascending_and_keep_unscheduled_last", () => {
    const later = createStep("Later", "Done", "Boundary", null, "2026-09-25", null);
    const earlier = createStep("Earlier", "Done", "Boundary", null, "2026-09-20", null);
    const loose = createStep("Loose", "Done", "Boundary");
    const state = AppState.create(makeRoute("Route", later, earlier, loose));

    const buckets = TaskBoardPresentation.calendarBuckets(state);

    expect(buckets.map((bucket) => bucket.date)).toEqual(["2026-09-20", "2026-09-25", null]);
    expect(buckets[0]!.tasks).toHaveLength(1);
    expect(buckets[0]!.tasks[0]!.action).toBe("Earlier");
    expect(buckets[2]!.tasks[0]!.action).toBe("Loose");
  });

  it("Calendar_buckets_place_the_all_day_row_before_timed_tasks", () => {
    const allDay = createStep("All day", "Done", "Boundary", null, "2026-09-22", null);
    const afternoon = createStep("Afternoon", "Done", "Boundary", null, "2026-09-22", "15:00:00");
    const morning = createStep("Morning", "Done", "Boundary", null, "2026-09-22", "09:30:00");
    const state = AppState.create(makeRoute("Route", allDay, afternoon, morning));

    const buckets = TaskBoardPresentation.calendarBuckets(state);

    expect(buckets).toHaveLength(1);
    expect(buckets[0]!.date).toBe("2026-09-22");
    expect(buckets[0]!.tasks.map((task) => task.action)).toEqual(["All day", "Morning", "Afternoon"]);
  });

  it("Filter_matches_action_or_route_title_and_keeps_existing_order", () => {
    const tasks: TaskProjection[] = [
      {
        routeId: newId(),
        routeTitle: "Quarterly report",
        routeLifecycle: RouteLifecycle.Draft,
        stepId: newId(),
        action: "Collect numbers",
        position: 0,
        isReady: true,
        plannedDate: null,
        plannedTime: null,
      },
      {
        routeId: newId(),
        routeTitle: "Morning routine",
        routeLifecycle: RouteLifecycle.Draft,
        stepId: newId(),
        action: "Wash face",
        position: 0,
        isReady: true,
        plannedDate: null,
        plannedTime: null,
      },
    ];

    expect(TaskBoardPresentation.filter(tasks, "quarterly")).toHaveLength(1);
    expect(TaskBoardPresentation.filter(tasks, "quarterly")[0]!.action).toBe("Collect numbers");
    expect(TaskBoardPresentation.filter(tasks, "WASH")).toHaveLength(1);
    expect(TaskBoardPresentation.filter(tasks, "WASH")[0]!.action).toBe("Wash face");
    expect(TaskBoardPresentation.filter(tasks, "   ")).toHaveLength(2);
    expect(TaskBoardPresentation.filter(tasks, "nothing")).toHaveLength(0);
  });
});