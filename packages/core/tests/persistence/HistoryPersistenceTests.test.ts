import { describe, expect, it } from "vitest";
import { AppState, createStep } from "../../src/domain/models.js";
import { HistoryEventKind } from "../../src/domain/types.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { SqliteStateStore } from "../../src/persistence/sqlite-state-store.js";
import { makeRoute } from "../domain/test-helpers.js";
import { cleanupDatabase, newDatabasePath } from "./test-helpers.js";

describe("HistoryPersistenceTests", () => {
  it("History_survives_store_recreation", async () => {
    const path = newDatabasePath("daily-core-history");
    try {
      const route = makeRoute("Prepare the session", createStep("Check input", "Done", "Boundary"));
      const at = new Date("2026-09-21T08:00:00.000Z");
      const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, at);

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.history).toHaveLength(1);
      const recorded = recovered.history[0]!;
      expect(recorded.kind).toBe(HistoryEventKind.RouteStarted);
      expect(recorded.routeId).toBe(route.id);
      expect(recorded.summary).toBe("Prepare the session");
      expect(recorded.occurredAt.getTime()).toBe(at.getTime());
    } finally {
      cleanupDatabase(path);
    }
  });

  it("A_payload_written_before_history_existed_still_loads_without_events", async () => {
    const path = newDatabasePath("daily-core-history");
    try {
      const route = makeRoute("Legacy route", createStep("Action", "Done", "Boundary"));
      const state = StateTransitions.selectActiveRouteAt(
        AppState.create(route),
        route.id,
        new Date("2026-09-21T08:00:00.000Z"),
      );
      await SqliteStateStore.forPath(path).save(state);
      await SqliteStateStore.forPath(path).mutatePayload((document) => {
        delete document.history;
      });

      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.history).toHaveLength(0);
      expect(recovered.route(route.id).title).toBe("Legacy route");
    } finally {
      cleanupDatabase(path);
    }
  });
});
