import { describe, expect, it } from "vitest";
import { AppState, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { GuideScreen, guidePresentationFrom } from "../../src/presentation/guide-presentation.js";
import { makeRoute } from "../domain/test-helpers.js";

describe("GuidePresentationTests", () => {
  it("Guide_presentation_exposes_only_the_commands_allowed_by_the_execution_mode", () => {
    const fallbackRoute = makeRoute(
      "Fallback",
      createStep("Action", "Done", "Boundary", "Fallback action"),
    );
    const fallbackState = StateTransitions.startFallback(
      StateTransitions.selectActiveRoute(AppState.create(fallbackRoute), fallbackRoute.id),
    );
    const fallback = guidePresentationFrom(fallbackState);

    expect(fallback.screen).toBe(GuideScreen.Fallback);
    expect(fallback.action).toBe("Fallback action");
    expect(fallback.canCompleteFallback).toBe(true);
    expect(fallback.canCompleteCurrentStep).toBe(false);
    expect(fallback.canStartFallback).toBe(false);

    const blockedRoute = makeRoute("Blocked", createStep("Action", "Done", "Boundary"));
    const blockedState = StateTransitions.recordBlockAndPause(
      StateTransitions.selectActiveRoute(AppState.create(blockedRoute), blockedRoute.id),
      "I cannot find the file",
      new Date(),
    );
    const blocked = guidePresentationFrom(blockedState);

    expect(blocked.screen).toBe(GuideScreen.Blocked);
    expect(blocked.canReturnFromBlocked).toBe(true);
    expect(blocked.canPause).toBe(true);
    expect(blocked.canCompleteCurrentStep).toBe(false);

    const idle = guidePresentationFrom(AppState.create());
    expect(idle.screen).toBe(GuideScreen.NoActiveRoute);
    expect(idle.canCapture).toBe(true);
  });

  it("Guide_presentation_includes_route_and_step_context_for_an_active_route", () => {
    const route = makeRoute(
      "Prepare quarterly report",
      createStep("Collect source numbers", "The source workbook is complete", "Do not format the report yet"),
      createStep("Write the outline", "The sections are named", "Do not polish the prose yet"),
    );
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);

    const presentation = guidePresentationFrom(state);

    expect(presentation.routeTitle).toBe("Prepare quarterly report");
    expect(presentation.stepProgress).toBe("1/2 步");
  });
});