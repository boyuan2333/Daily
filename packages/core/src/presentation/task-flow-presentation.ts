import type { AppState } from "../domain/models.js";
import { RouteLifecycle, type TaskFlow } from "../domain/types.js";
import type { Id } from "../domain/ids.js";

export enum RoutesSectionView {
  Routes = "Routes",
  TaskFlows = "TaskFlows",
}

export interface TaskFlowSummary {
  readonly flow: TaskFlow;
  readonly stepCount: number;
  readonly hasUnfinishedInstance: boolean;
  readonly instanceRouteId: Id | null;
}

export const TaskFlowPresentation = {
  flows(state: AppState): TaskFlowSummary[] {
    return [...state.taskFlows]
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "accent" }))
      .map((flow) => {
        const instance = state.routes.find(
          (route) =>
            route.sourceTaskFlowId === flow.id &&
            (route.lifecycle === RouteLifecycle.Draft ||
              route.lifecycle === RouteLifecycle.Active ||
              route.lifecycle === RouteLifecycle.Paused),
        );
        return {
          flow,
          stepCount: flow.steps.length,
          hasUnfinishedInstance: instance != null,
          instanceRouteId: instance?.id ?? null,
        };
      });
  },
};
