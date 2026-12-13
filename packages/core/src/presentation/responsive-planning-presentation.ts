import type { Id } from "../domain/ids.js";
import { PlanningDestination, PlanningDetail, RouteDetailMode } from "./planning-types.js";

export interface PlanningListContext {
  readonly groupingKey: string;
  readonly selectedItemId: Id | null;
  readonly scrollOffset: number;
}

export interface ResponsivePlanningPresentation {
  readonly isCompact: boolean;
  readonly destination: PlanningDestination;
  readonly detail: PlanningDetail;
  readonly routes: PlanningListContext;
  readonly inbox: PlanningListContext;
  readonly routeMode: RouteDetailMode;
}

function listContext(
  groupingKey = "status",
  selectedItemId: Id | null = null,
  scrollOffset = 0,
): PlanningListContext {
  return { groupingKey, selectedItemId, scrollOffset };
}

export function isCompactWidth(width: number): boolean {
  return width > 0 && width < 860;
}

export function createResponsivePlanning(width: number): ResponsivePlanningPresentation {
  return {
    isCompact: isCompactWidth(width),
    destination: PlanningDestination.Routes,
    detail: PlanningDetail.None,
    routes: listContext(),
    inbox: listContext(),
    routeMode: RouteDetailMode.ReadOnly,
  };
}

function ensureRouteDetail(state: ResponsivePlanningPresentation): void {
  if (state.detail !== PlanningDetail.Route) {
    throw new Error("Route editing requires an open route detail.");
  }
}

export const ResponsivePlanning = {
  create: createResponsivePlanning,
  isCompactWidth,

  withWidth(state: ResponsivePlanningPresentation, width: number): ResponsivePlanningPresentation {
    return { ...state, isCompact: isCompactWidth(width) };
  },

  openDetail(
    state: ResponsivePlanningPresentation,
    destination: PlanningDestination,
    itemId: Id,
    listScrollOffset: number,
  ): ResponsivePlanningPresentation {
    if (destination !== PlanningDestination.Routes && destination !== PlanningDestination.Inbox) {
      throw new RangeError("Only Routes and Inbox have compact detail views.");
    }
    const detail =
      destination === PlanningDestination.Routes ? PlanningDetail.Route : PlanningDetail.Inbox;
    const context = listContext(
      destination === PlanningDestination.Routes ? state.routes.groupingKey : state.inbox.groupingKey,
      itemId,
      listScrollOffset,
    );
    return {
      ...state,
      destination,
      detail,
      routeMode: RouteDetailMode.ReadOnly,
      routes: destination === PlanningDestination.Routes ? context : state.routes,
      inbox: destination === PlanningDestination.Inbox ? context : state.inbox,
    };
  },

  beginRouteEdit(state: ResponsivePlanningPresentation): ResponsivePlanningPresentation {
    ensureRouteDetail(state);
    return { ...state, routeMode: RouteDetailMode.Editing };
  },

  endRouteEdit(state: ResponsivePlanningPresentation): ResponsivePlanningPresentation {
    ensureRouteDetail(state);
    return { ...state, routeMode: RouteDetailMode.ReadOnly };
  },

  openRouteForCreate(state: ResponsivePlanningPresentation): ResponsivePlanningPresentation {
    return {
      ...state,
      destination: PlanningDestination.Routes,
      detail: PlanningDetail.RouteEditor,
      routeMode: RouteDetailMode.Editing,
      routes: { ...state.routes, selectedItemId: null },
    };
  },

  finishRouteEditor(
    state: ResponsivePlanningPresentation,
    savedRouteId: Id | null,
  ): ResponsivePlanningPresentation {
    return {
      ...state,
      detail: savedRouteId == null ? PlanningDetail.None : PlanningDetail.Route,
      routeMode: RouteDetailMode.ReadOnly,
      routes: { ...state.routes, selectedItemId: savedRouteId },
    };
  },

  returnToList(state: ResponsivePlanningPresentation): ResponsivePlanningPresentation {
    return { ...state, detail: PlanningDetail.None, routeMode: RouteDetailMode.ReadOnly };
  },
};
