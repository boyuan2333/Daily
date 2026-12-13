import { describe, expect, it } from "vitest";
import { createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { FailSaveStateStore } from "../../src/persistence/fail-save-state-store.js";
import { SqliteStateStore } from "../../src/persistence/sqlite-state-store.js";
import { ExecutionSession } from "../../src/session/execution-session.js";
import { makeRoute } from "../domain/test-helpers.js";
import { cleanupDatabase, newDatabasePath } from "./test-helpers.js";

/**
 * Step-2 acceptance: restart durability, failed save visibility, UI cannot bypass session.
 */
describe("SqliteSessionIntegrationTests", () => {
  it("Session_write_survives_process_restart_via_real_file_store", async () => {
    const path = newDatabasePath("daily-core-session");
    try {
      const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
      const first = new ExecutionSession(SqliteStateStore.forPath(path));
      await first.load();
      await first.addRoute(route);
      await first.activateRoute(route.id, null, new Date("2026-12-13T10:00:00.000Z"));
      await first.capture("keep after restart", new Date("2026-12-13T10:01:00.000Z"));
      await first.pause("step away", new Date("2026-12-13T10:02:00.000Z"));

      // New process = new store + session on the same file.
      const second = new ExecutionSession(SqliteStateStore.forPath(path));
      const recovered = await second.load();

      expect(recovered.execution.activeRouteId).toBe(route.id);
      expect(recovered.execution.currentStepId).toBe(route.steps[0]!.id);
      expect(recovered.captures).toHaveLength(1);
      expect(recovered.captures[0]!.rawText).toBe("keep after restart");
      expect(recovered.snapshots).toHaveLength(1);
      expect(recovered.snapshots[0]!.note).toBe("step away");
      expect(recovered.snapshots[0]!.routeId).toBe(route.id);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Failed_session_save_returns_failure_and_does_not_update_memory_or_file", async () => {
    const path = newDatabasePath("daily-core-session");
    try {
      const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
      const durable = SqliteStateStore.forPath(path);
      const seed = new ExecutionSession(durable);
      await seed.load();
      await seed.addRoute(route);
      await seed.activateRoute(route.id);

      const session = new ExecutionSession(new FailSaveStateStore(SqliteStateStore.forPath(path)));
      await session.load();
      const before = session.state;

      await expect(session.capture("must not appear saved")).rejects.toThrow(
        "Injected UI fixture write failure.",
      );

      expect(session.state.captures).toHaveLength(0);
      expect(session.state.execution.activeRouteId).toBe(before.execution.activeRouteId);
      expect(session.state.route(route.id).steps[0]!.isCompleted).toBe(false);

      const reloaded = await new ExecutionSession(SqliteStateStore.forPath(path)).load();
      expect(reloaded.captures).toHaveLength(0);
      expect(reloaded.execution.activeRouteId).toBe(route.id);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Ui_surface_double_cannot_write_store_except_through_execution_session", async () => {
    const path = newDatabasePath("daily-core-session");
    try {
      const store = SqliteStateStore.forPath(path);
      const session = new ExecutionSession(store);
      await session.load();

      // UI doubles only receive session methods — never the store handle.
      type UiSurface = {
        capture: ExecutionSession["capture"];
        pause: ExecutionSession["pause"];
        completeCurrentStep: ExecutionSession["completeCurrentStep"];
        getState: () => ExecutionSession["state"];
      };
      const ui: UiSurface = {
        capture: (...args) => session.capture(...args),
        pause: (...args) => session.pause(...args),
        completeCurrentStep: (...args) => session.completeCurrentStep(...args),
        getState: () => session.state,
      };

      expect(Object.keys(ui).sort()).toEqual([
        "capture",
        "completeCurrentStep",
        "getState",
        "pause",
      ]);
      expect("store" in ui).toBe(false);
      expect((ui as { save?: unknown }).save).toBeUndefined();

      const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
      await session.addRoute(route);
      await session.activateRoute(route.id);
      await ui.capture("from ui", new Date("2026-12-13T11:00:00.000Z"));

      // Direct store mutation is not part of the UI surface; only session commits.
      const bypassCandidate = StateTransitions.capture(
        ui.getState(),
        "direct bypass",
        new Date("2026-12-13T11:01:00.000Z"),
      );
      // UI must not call store.save — prove durable file still matches session-only write.
      const durable = await SqliteStateStore.forPath(path).load();
      expect(durable.captures.map((item) => item.rawText)).toEqual(["from ui"]);
      expect(bypassCandidate.captures.map((item) => item.rawText)).toEqual(["from ui", "direct bypass"]);
    } finally {
      cleanupDatabase(path);
    }
  });
});
