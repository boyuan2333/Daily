import type { AppState } from "../domain/models.js";
import { RouteLifecycle, type DateOnly, type TimeOnly } from "../domain/types.js";
import type { Id } from "../domain/ids.js";

export enum TasksView {
  Calendar = "Calendar",
  List = "List",
}

export interface TaskProjection {
  readonly routeId: Id;
  readonly routeTitle: string;
  readonly routeLifecycle: RouteLifecycle;
  readonly stepId: Id;
  readonly action: string;
  readonly position: number;
  readonly isReady: boolean;
  readonly plannedDate: DateOnly | null;
  readonly plannedTime: TimeOnly | null;
}

export interface TaskBucket {
  readonly date: DateOnly | null;
  readonly tasks: readonly TaskProjection[];
}

export const TaskBoardPresentation = {
  tasks(state: AppState, query: string | null = null): TaskProjection[] {
    const projections = [...state.routes]
      .filter((route) => route.lifecycle !== RouteLifecycle.Archived)
      .sort((a, b) => {
        const byTitle = a.title.localeCompare(b.title, undefined, { sensitivity: "accent" });
        return byTitle !== 0 ? byTitle : a.id.localeCompare(b.id);
      })
      .flatMap((route) =>
        [...route.steps]
          .filter((step) => !step.isCompleted)
          .sort((a, b) => a.position - b.position)
          .map(
            (step): TaskProjection => ({
              routeId: route.id,
              routeTitle: route.title,
              routeLifecycle: route.lifecycle,
              stepId: step.id,
              action: step.action,
              position: step.position,
              isReady: !!step.completionStandard?.trim(),
              plannedDate: step.plannedDate,
              plannedTime: step.plannedTime,
            }),
          ),
      );
    return TaskBoardPresentation.filter(projections, query);
  },

  calendarBuckets(state: AppState, query: string | null = null): TaskBucket[] {
    const tasks = TaskBoardPresentation.tasks(state, query);
    const dated = tasks.filter((task) => task.plannedDate != null);
    const byDate = new Map<DateOnly, TaskProjection[]>();
    for (const task of dated) {
      const key = task.plannedDate!;
      const list = byDate.get(key) ?? [];
      list.push(task);
      byDate.set(key, list);
    }
    const buckets: TaskBucket[] = [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, group]) => ({
        date,
        tasks: [...group].sort((a, b) => {
          const aTime = a.plannedTime ?? "00:00:00";
          const bTime = b.plannedTime ?? "00:00:00";
          if (aTime !== bTime) {
            return aTime.localeCompare(bTime);
          }
          const byTitle = a.routeTitle.localeCompare(b.routeTitle, undefined, { sensitivity: "accent" });
          return byTitle !== 0 ? byTitle : a.position - b.position;
        }),
      }));

    const unscheduled = tasks.filter((task) => task.plannedDate == null);
    if (unscheduled.length > 0) {
      buckets.push({ date: null, tasks: unscheduled });
    }
    return buckets;
  },

  filter(tasks: readonly TaskProjection[], query: string | null | undefined): TaskProjection[] {
    const normalized = query?.trim();
    if (!normalized) {
      return [...tasks];
    }
    return tasks.filter(
      (task) =>
        task.action.toLowerCase().includes(normalized.toLowerCase()) ||
        task.routeTitle.toLowerCase().includes(normalized.toLowerCase()),
    );
  },
};
