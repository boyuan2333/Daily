import { expect } from "vitest";
import { createRoute } from "../../src/domain/models.js";
import type { ExecutionState, HistoryEvent, Route, Step } from "../../src/domain/types.js";
import type { AppState } from "../../src/domain/models.js";

/** C# `Route.Create(title, steps...)` variadic parity (avoids projectId overload ambiguity). */
export function makeRoute(title: string, ...steps: Step[]): Route {
  return createRoute(title, steps);
}

export function expectExecutionEqual(a: ExecutionState, b: ExecutionState): void {
  expect(a.activeRouteId).toBe(b.activeRouteId);
  expect(a.currentStepId).toBe(b.currentStepId);
  expect(a.mode).toBe(b.mode);
}

export function expectHistoryEventEqual(a: HistoryEvent, b: HistoryEvent): void {
  expect(a.kind).toBe(b.kind);
  expect(a.routeId).toBe(b.routeId);
  expect(a.stepId).toBe(b.stepId);
  expect(a.summary).toBe(b.summary);
  expect(a.occurredAt.getTime()).toBe(b.occurredAt.getTime());
}

export function expectStepsDeepEqual(a: readonly Step[], b: readonly Step[]): void {
  expect(a.length).toBe(b.length);
  for (let i = 0; i < a.length; i++) {
    expect(a[i]).toEqual(b[i]);
  }
}

export function expectRouteDeepEqual(a: Route, b: Route): void {
  expect(a).toEqual(b);
}

export function expectUnchangedAsideFromBehavioralEvents(before: AppState, after: AppState): void {
  expectExecutionEqual(before.execution, after.execution);
  expect(before.routes).toBe(after.routes);
  expect(before.snapshots).toBe(after.snapshots);
  expect(before.captures).toBe(after.captures);
  expect(before.history).toBe(after.history);
}