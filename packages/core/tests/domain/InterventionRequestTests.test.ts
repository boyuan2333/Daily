import { describe, expect, it } from "vitest";
import { assembleIntervention, buildInterventionRoutingInput } from "../../src/domain/intervention-request.js";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { InterventionWindow } from "../../src/domain/types.js";

const now = new Date("2026-12-16T08:00:00.000Z");

describe("InterventionRequestTests", () => {
  it("unstarted_active_step_assembles_cold_start_without_other_routes_or_captures", async () => {
    const current = createStep("打开笔记应用", "笔记窗口可见", "不要打开聊天");
    const other = createStep("别的动作", "做完", "不要混入");
    let state = AppState.create(
      createRoute("晨间接续演示", current),
      createRoute("另一条路线", other),
    );
    state = StateTransitions.selectActiveRouteAt(state, state.routes[0]!.id, now);
    state = StateTransitions.capture(state, "不应外发的捕获原文", now);

    const assembled = assembleIntervention(state, now);
    expect(assembled.window).toBe(InterventionWindow.ColdStart);
    expect(assembled.request).not.toBeNull();
    expect(assembled.request!.taskContext.routeTitle).toBe("晨间接续演示");
    expect(assembled.request!.taskContext.actionText).toBe("打开笔记应用");
    expect(assembled.request!.taskContext.captureRawText).toBeNull();
    expect(JSON.stringify(assembled.request)).not.toContain("另一条路线");
    expect(JSON.stringify(assembled.request)).not.toContain("不应外发的捕获原文");
    expect(JSON.stringify(assembled.request)).not.toContain("apiKey");
  });

  it("silence_window_does_not_assemble_a_request", () => {
    const step = createStep("写一句", "有一行字", "不要扩写");
    let state = AppState.create(createRoute("路线", step));
    state = StateTransitions.selectActiveRouteAt(state, state.routes[0]!.id, now);
    state = StateTransitions.recordGuideStepShown(state, state.routes[0]!.id, step.id, now);
    state = StateTransitions.completeCurrentStep(state, now);
    // After completing the only step, there is no active route; without a fresh closure target mismatch
    // the next assemble at the same instant is still closure for the just-completed step.
    const later = new Date(now.getTime() + 10 * 60_000);
    const assembled = assembleIntervention(state, later);
    expect(assembled.window).toBe(InterventionWindow.Silent);
    expect(assembled.request).toBeNull();
  });

  it("guide_step_shown_marks_step_started", () => {
    const step = createStep("写一句", "有一行字", "不要扩写");
    let state = AppState.create(createRoute("路线", step));
    state = StateTransitions.selectActiveRouteAt(state, state.routes[0]!.id, now);
    expect(buildInterventionRoutingInput(state, now).stepHasStarted).toBe(false);
    state = StateTransitions.recordGuideStepShown(state, state.routes[0]!.id, step.id, now);
    expect(buildInterventionRoutingInput(state, now).stepHasStarted).toBe(true);
  });
});
