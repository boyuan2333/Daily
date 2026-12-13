import { describe, expect, it } from "vitest";
import { newId } from "../../src/domain/ids.js";
import { ResponsivePlanning } from "../../src/presentation/responsive-planning-presentation.js";
import {
  PlanningDestination,
  PlanningDetail,
  RouteDetailMode,
} from "../../src/presentation/planning-types.js";

describe("ResponsivePlanningTests", () => {
  it("Compact_planning_uses_list_to_detail_state_and_restores_the_list_context", () => {
    let state = ResponsivePlanning.create(960);
    state = ResponsivePlanning.withWidth(state, 520);
    const routeId = newId();
    state = ResponsivePlanning.openDetail(state, PlanningDestination.Routes, routeId, 184);

    expect(state.detail).toBe(PlanningDetail.Route);
    expect(state.routes.selectedItemId).toBe(routeId);

    state = ResponsivePlanning.returnToList(state);

    expect(state.detail).toBe(PlanningDetail.None);
    expect(state.routes.scrollOffset).toBe(184);
    expect(state.routes.selectedItemId).toBe(routeId);
  });

  it("Planning_destinations_cover_four_sections_plus_secondary_archive", () => {
    expect(Object.values(PlanningDestination)).toEqual([
      PlanningDestination.Tasks,
      PlanningDestination.Routes,
      PlanningDestination.Inbox,
      PlanningDestination.Review,
      PlanningDestination.Archive,
    ]);
  });

  it("Switching_destination_preserves_the_other_section_list_context", () => {
    const routeId = newId();
    let presentation = ResponsivePlanning.create(520);
    presentation = ResponsivePlanning.openDetail(presentation, PlanningDestination.Routes, routeId, 184);
    presentation = ResponsivePlanning.returnToList(presentation);
    presentation = { ...presentation, destination: PlanningDestination.Inbox };

    expect(presentation.destination).toBe(PlanningDestination.Inbox);
    expect(presentation.detail).toBe(PlanningDetail.None);
    expect(presentation.routes.selectedItemId).toBe(routeId);
    expect(presentation.routes.scrollOffset).toBe(184);
  });

  it("Sections_without_a_detail_view_yet_reject_open_detail", () => {
    const presentation = ResponsivePlanning.create(520);

    expect(() => ResponsivePlanning.openDetail(presentation, PlanningDestination.Tasks, newId(), 0)).toThrow(
      RangeError,
    );
    expect(() => ResponsivePlanning.openDetail(presentation, PlanningDestination.Review, newId(), 0)).toThrow(
      RangeError,
    );
    expect(() => ResponsivePlanning.openDetail(presentation, PlanningDestination.Archive, newId(), 0)).toThrow(
      RangeError,
    );
  });

  it("Route_detail_opens_read_only", () => {
    const state = ResponsivePlanning.openDetail(
      ResponsivePlanning.create(960),
      PlanningDestination.Routes,
      newId(),
      0,
    );

    expect(state.detail).toBe(PlanningDetail.Route);
    expect(state.routeMode).toBe(RouteDetailMode.ReadOnly);
  });

  it("Explicit_edit_switches_to_editing_and_ending_edit_returns_to_read_only", () => {
    const routeId = newId();
    const readOnly = ResponsivePlanning.openDetail(
      ResponsivePlanning.create(960),
      PlanningDestination.Routes,
      routeId,
      0,
    );

    const editing = ResponsivePlanning.beginRouteEdit(readOnly);

    expect(editing.routeMode).toBe(RouteDetailMode.Editing);
    expect(editing.routes.selectedItemId).toBe(routeId);

    const back = ResponsivePlanning.endRouteEdit(editing);

    expect(back.routeMode).toBe(RouteDetailMode.ReadOnly);
    expect(back.routes.selectedItemId).toBe(routeId);
  });

  it("Editing_cannot_be_entered_without_an_open_route_detail", () => {
    const noDetail = ResponsivePlanning.create(960);

    expect(() => ResponsivePlanning.beginRouteEdit(noDetail)).toThrow();
  });

  it("Creating_a_route_opens_the_separate_route_editor_with_no_selected_route", () => {
    const state = ResponsivePlanning.openRouteForCreate(ResponsivePlanning.create(960));

    expect(state.detail).toBe(PlanningDetail.RouteEditor);
    expect(state.routeMode).toBe(RouteDetailMode.Editing);
    expect(state.routes.selectedItemId).toBeNull();
  });

  it("Ending_the_create_editor_returns_to_the_detail_of_the_saved_route", () => {
    const savedId = newId();
    const state = ResponsivePlanning.finishRouteEditor(
      ResponsivePlanning.openRouteForCreate(ResponsivePlanning.create(960)),
      savedId,
    );

    expect(state.detail).toBe(PlanningDetail.Route);
    expect(state.routeMode).toBe(RouteDetailMode.ReadOnly);
    expect(state.routes.selectedItemId).toBe(savedId);
  });

  it("Cancelling_the_create_editor_returns_to_the_list_with_nothing_selected", () => {
    const state = ResponsivePlanning.finishRouteEditor(
      ResponsivePlanning.openRouteForCreate(ResponsivePlanning.create(960)),
      null,
    );

    expect(state.detail).toBe(PlanningDetail.None);
    expect(state.routeMode).toBe(RouteDetailMode.ReadOnly);
    expect(state.routes.selectedItemId).toBeNull();
  });

  it("Returning_to_the_list_clears_the_edit_mode_and_keeps_the_list_context", () => {
    const state = ResponsivePlanning.returnToList(
      ResponsivePlanning.beginRouteEdit(
        ResponsivePlanning.openDetail(ResponsivePlanning.create(960), PlanningDestination.Routes, newId(), 184),
      ),
    );

    expect(state.detail).toBe(PlanningDetail.None);
    expect(state.routeMode).toBe(RouteDetailMode.ReadOnly);
    expect(state.routes.scrollOffset).toBe(184);
  });

  it("Inbox_detail_carries_no_route_edit_mode", () => {
    const state = ResponsivePlanning.openDetail(
      ResponsivePlanning.create(960),
      PlanningDestination.Inbox,
      newId(),
      0,
    );

    expect(state.detail).toBe(PlanningDetail.Inbox);
    expect(state.routeMode).toBe(RouteDetailMode.ReadOnly);
  });
});