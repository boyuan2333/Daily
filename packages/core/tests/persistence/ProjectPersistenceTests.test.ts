import { describe, expect, it } from "vitest";
import { AppState, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { SqliteStateStore } from "../../src/persistence/sqlite-state-store.js";
import { makeRoute } from "../domain/test-helpers.js";
import { cleanupDatabase, newDatabasePath } from "./test-helpers.js";

describe("ProjectPersistenceTests", () => {
  it("Projects_and_route_ownership_survive_store_recreation", async () => {
    const path = newDatabasePath("daily-core-project");
    try {
      const route = makeRoute(
        "Prepare the session",
        createStep("Check input", "Input checked", "Do not record yet"),
      );
      const state = StateTransitions.setRouteProject(AppState.create(route), route.id, "Graduation recording");

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.projects).toHaveLength(1);
      const project = recovered.projects[0]!;
      expect(project.name).toBe("Graduation recording");
      expect(recovered.route(route.id).projectId).toBe(project.id);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("A_payload_written_before_projects_existed_still_loads_as_unassigned", async () => {
    const path = newDatabasePath("daily-core-project");
    try {
      const route = makeRoute("Legacy route", createStep("Action", "Done", "Boundary"));
      await SqliteStateStore.forPath(path).save(AppState.create(route));
      await SqliteStateStore.forPath(path).mutatePayload((document) => {
        delete document.projects;
      });

      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.projects).toHaveLength(0);
      expect(recovered.route(route.id).projectId).toBeNull();
      expect(recovered.route(route.id).title).toBe("Legacy route");
    } finally {
      cleanupDatabase(path);
    }
  });
});
