import type { AppState } from "../domain/models.js";
import { currentStep } from "../domain/models.js";
import { RouteLifecycle, type Route } from "../domain/types.js";

export interface RouteListSection {
  readonly title: string;
  readonly routes: readonly Route[];
}

export interface RouteListItem {
  readonly route: Route;
  readonly nextAction: string;
  readonly progressText: string;
  readonly pausedAt: Date | null;
  readonly completionStandard: string | null;
  readonly doNotDo: string | null;
  readonly pauseNote: string | null;
  readonly fallbackAction: string | null;
  readonly isPaused: boolean;
}

function contains(value: string, query: string): boolean {
  return value.toLowerCase().includes(query.toLowerCase());
}

function lifecycleOrder(lifecycle: RouteLifecycle): number {
  switch (lifecycle) {
    case RouteLifecycle.Active:
      return 0;
    case RouteLifecycle.Paused:
      return 1;
    case RouteLifecycle.Draft:
      return 2;
    case RouteLifecycle.Completed:
      return 3;
    default:
      return 4;
  }
}

function orderRoutes(state: AppState, lifecycle: RouteLifecycle): Route[] {
  const routes = state.routes.filter((route) => route.lifecycle === lifecycle);
  if (lifecycle === RouteLifecycle.Paused) {
    return [...routes].sort((a, b) => {
      const aPause = state.newestValidSnapshotFor(a.id)?.pausedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
      const bPause = state.newestValidSnapshotFor(b.id)?.pausedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
      if (bPause !== aPause) {
        return bPause - aPause;
      }
      return a.title.localeCompare(b.title);
    });
  }
  return [...routes].sort((a, b) => a.title.localeCompare(b.title));
}

function orderByLifecycle(state: AppState, routes: Iterable<Route>): Route[] {
  return [...routes].sort((a, b) => {
    const order = lifecycleOrder(a.lifecycle) - lifecycleOrder(b.lifecycle);
    if (order !== 0) {
      return order;
    }
    const aPause =
      a.lifecycle === RouteLifecycle.Paused
        ? (state.newestValidSnapshotFor(a.id)?.pausedAt?.getTime() ?? Number.NEGATIVE_INFINITY)
        : Number.NEGATIVE_INFINITY;
    const bPause =
      b.lifecycle === RouteLifecycle.Paused
        ? (state.newestValidSnapshotFor(b.id)?.pausedAt?.getTime() ?? Number.NEGATIVE_INFINITY)
        : Number.NEGATIVE_INFINITY;
    if (bPause !== aPause) {
      return bPause - aPause;
    }
    return a.title.localeCompare(b.title);
  });
}

export const RouteListPresentation = {
  UnassignedSectionTitle: "Unassigned",

  search(state: AppState, query: string | null | undefined): Route[] {
    const normalized = query?.trim();
    const routes = state.routes.filter((route) => route.lifecycle !== RouteLifecycle.Archived);
    if (!normalized) {
      return [...routes].sort((a, b) => a.title.localeCompare(b.title));
    }
    return routes
      .filter((route) => {
        const item = RouteListPresentation.describe(state, route);
        return (
          contains(route.title, normalized) ||
          contains(item.nextAction, normalized) ||
          contains(RouteListPresentation.projectName(state, route) ?? "", normalized)
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  },

  groupByStatus(state: AppState): RouteListSection[] {
    const sections: { title: string; lifecycle: RouteLifecycle }[] = [
      { title: "Current", lifecycle: RouteLifecycle.Active },
      { title: "Paused", lifecycle: RouteLifecycle.Paused },
      { title: "Draft", lifecycle: RouteLifecycle.Draft },
      { title: "Completed", lifecycle: RouteLifecycle.Completed },
    ];
    return sections
      .map((section) => ({
        title: section.title,
        routes: orderRoutes(state, section.lifecycle),
      }))
      .filter((section) => section.routes.length > 0);
  },

  groupByProject(state: AppState): RouteListSection[] {
    const sections: RouteListSection[] = [];
    const projects = [...state.projects].sort((a, b) => {
      const byName = a.name.localeCompare(b.name, undefined, { sensitivity: "accent" });
      return byName !== 0 ? byName : a.id.localeCompare(b.id);
    });
    for (const project of projects) {
      const routes = orderByLifecycle(
        state,
        state.routes.filter(
          (route) => route.lifecycle !== RouteLifecycle.Archived && route.projectId === project.id,
        ),
      );
      if (routes.length > 0) {
        sections.push({ title: project.name, routes });
      }
    }
    const unassigned = orderByLifecycle(
      state,
      state.routes.filter(
        (route) => route.lifecycle !== RouteLifecycle.Archived && route.projectId == null,
      ),
    );
    if (unassigned.length > 0) {
      sections.push({ title: RouteListPresentation.UnassignedSectionTitle, routes: unassigned });
    }
    return sections;
  },

  projectName(state: AppState, route: Route): string | null {
    if (route.projectId == null) {
      return null;
    }
    return state.projects.find((project) => project.id === route.projectId)?.name ?? null;
  },

  describe(state: AppState, route: Route): RouteListItem {
    const step = currentStep(route);
    const snapshot = state.newestValidSnapshotFor(route.id);
    const actionStep = snapshot
      ? (route.steps.find((candidate) => candidate.id === snapshot.stepId) ?? step)
      : step;

    return {
      route,
      nextAction: snapshot?.currentAction ?? actionStep?.action ?? "没有未完成的动作",
      progressText: `${route.steps.filter((s) => s.isCompleted).length}/${route.steps.length}`,
      pausedAt: snapshot?.pausedAt ?? null,
      completionStandard: snapshot?.completionStandard ?? actionStep?.completionStandard ?? null,
      doNotDo: snapshot?.doNotDo ?? actionStep?.doNotDo ?? null,
      pauseNote: snapshot?.note ?? null,
      fallbackAction: snapshot?.fallbackAction ?? actionStep?.fallbackAction ?? null,
      isPaused: route.lifecycle === RouteLifecycle.Paused,
    };
  },
};
