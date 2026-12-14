import { describe, expect, it } from "vitest";
import { AppState, createStep } from "../../src/domain/models.js";
import { PendingSuggestionKind } from "../../src/domain/types.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { SqliteStateStore } from "../../src/persistence/sqlite-state-store.js";
import { expectExecutionEqual, makeRoute } from "../domain/test-helpers.js";
import { cleanupDatabase, newDatabasePath } from "./test-helpers.js";

describe("BehavioralEventPersistenceTests", () => {
  it("Behavioral_events_and_suggestions_survive_store_recreation", async () => {
    const path = newDatabasePath("daily-core-behavior");
    try {
      const step = createStep("Action", "Done", "Boundary");
      const route = makeRoute("Route", step);
      const at = new Date("2026-12-11T16:00:00.000Z");
      let state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
      state = StateTransitions.recordGuideStepShown(state, route.id, step.id, new Date(at.getTime() + 60_000));
      state = StateTransitions.createPendingSuggestion(
        state,
        route.id,
        step.id,
        PendingSuggestionKind.Unblock,
        '{"title":"draft"}',
        new Date(at.getTime() + 120_000),
      );
      state = StateTransitions.setAiInterventionEnabled(state, true);

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.execution.activeRouteId).toBe(state.execution.activeRouteId);
      expect(recovered.execution.currentStepId).toBe(state.execution.currentStepId);
      expect(recovered.behavioralEvents).toHaveLength(1);
      expect(recovered.pendingSuggestions).toHaveLength(1);
      expect(recovered.aiInterventionEnabled).toBe(true);
      expect(recovered.history).toHaveLength(state.history.length);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Failed_save_does_not_persist_behavioral_event", async () => {
    const path = newDatabasePath("daily-core-behavior");
    try {
      const step = createStep("Action", "Done", "Boundary");
      const route = makeRoute("Route", step);
      const at = new Date("2026-12-11T17:00:00.000Z");
      const initial = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);
      await SqliteStateStore.forPath(path).save(initial);

      const candidate = StateTransitions.recordGuideStepShown(
        initial,
        route.id,
        step.id,
        new Date(at.getTime() + 60_000),
      );
      const failing = SqliteStateStore.forPath(path, () => {
        throw new Error("injected write failure");
      });

      await expect(failing.save(candidate)).rejects.toThrow("injected write failure");

      const recovered = await SqliteStateStore.forPath(path).load();
      expectExecutionEqual(initial.execution, recovered.execution);
      expect(recovered.behavioralEvents).toHaveLength(0);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Legacy_payload_without_behavioral_fields_loads", async () => {
    const path = newDatabasePath("daily-core-behavior");
    try {
      const route = makeRoute("Legacy", createStep("A", "B", "C"));
      const state = StateTransitions.selectActiveRouteAt(
        AppState.create(route),
        route.id,
        new Date("2026-12-11T18:00:00.000Z"),
      );
      await SqliteStateStore.forPath(path).save(state);
      await SqliteStateStore.forPath(path).mutatePayload((document) => {
        delete document.behavioralEvents;
        delete document.pendingSuggestions;
        delete document.aiInterventionEnabled;
      });

      const recovered = await SqliteStateStore.forPath(path).load();
      expect(recovered.behavioralEvents).toHaveLength(0);
      expect(recovered.pendingSuggestions).toHaveLength(0);
      expect(recovered.aiInterventionEnabled).toBe(false);
    } finally {
      cleanupDatabase(path);
    }
  });
});
