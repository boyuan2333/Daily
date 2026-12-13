import { describe, expect, it } from "vitest";
import { AppState, createTaskFlow, createTaskFlowStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { TaskFlowPresentation } from "../../src/presentation/task-flow-presentation.js";
import { ExecutionSession } from "../../src/session/execution-session.js";
import { MemoryStateStore } from "../../src/persistence/memory-state-store.js";
import { RouteLifecycle } from "../../src/domain/types.js";

const startedAt = new Date("2026-09-21T08:00:00.000Z");

describe("TaskFlowPresentationTests", () => {
  it("Flows_are_listed_alphabetically_and_report_an_unfinished_instance", () => {
    const morning = createTaskFlow("Morning routine", [createTaskFlowStep("Wash face", "Done", "Boundary")]);
    const evening = createTaskFlow("Evening routine", [createTaskFlowStep("Floss", "Done", "Boundary")]);
    let state = StateTransitions.addTaskFlow(AppState.create(), morning);
    state = StateTransitions.addTaskFlow(state, evening);

    const summaries = TaskFlowPresentation.flows(state);

    expect(summaries.map((item) => item.flow.title)).toEqual(["Evening routine", "Morning routine"]);
    expect(summaries.every((item) => !item.hasUnfinishedInstance)).toBe(true);
    expect(summaries.every((item) => item.stepCount === 1)).toBe(true);

    const started = StateTransitions.startTaskFlow(state, morning.id, startedAt);
    const afterStart = TaskFlowPresentation.flows(started);
    const resumed = afterStart.find((item) => item.flow.id === morning.id)!;

    expect(resumed.hasUnfinishedInstance).toBe(true);
    expect(resumed.instanceRouteId).not.toBeNull();
  });

  it("Task_flows_and_their_instances_survive_store_recreation", async () => {
    const flow = createTaskFlow("Morning routine", [
      createTaskFlowStep("Wash face", "Face is clean", "Do not rush"),
      createTaskFlowStep("Brush teeth", "Two minutes done", "Do not skip"),
    ]);
    let state = StateTransitions.startTaskFlow(
      StateTransitions.addTaskFlow(AppState.create(), flow),
      flow.id,
      startedAt,
    );

    const store = new MemoryStateStore(state);
    await store.save(state);
    const recovered = await store.load();

    expect(recovered.taskFlows).toHaveLength(1);
    expect(recovered.taskFlows[0]!.title).toBe("Morning routine");
    expect(recovered.taskFlows[0]!.steps.map((step) => step.action)).toEqual(["Wash face", "Brush teeth"]);
    expect(recovered.routes).toHaveLength(1);
    const instance = recovered.routes[0]!;
    expect(instance.sourceTaskFlowId).toBe(flow.id);
    expect(instance.id).toBe(recovered.execution.activeRouteId);
    expect(instance.lifecycle).toBe(RouteLifecycle.Active);

    const session = new ExecutionSession(store);
    await session.load();
    expect(session.state.taskFlows).toHaveLength(1);
    expect(session.state.execution.activeRouteId).toBe(instance.id);
  });
});