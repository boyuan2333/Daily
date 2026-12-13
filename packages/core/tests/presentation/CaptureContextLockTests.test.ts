import { describe, expect, it } from "vitest";
import { newId } from "../../src/domain/ids.js";
import { ExecutionMode } from "../../src/domain/types.js";
import { CaptureContextLock, type CaptureContext } from "../../src/presentation/capture-presentation.js";
import { PlanningDestination } from "../../src/presentation/planning-types.js";

describe("CaptureContextLockTests", () => {
  it("Capture_context_lock_preserves_the_origin_while_the_surface_is_open", () => {
    const routeId = newId();
    const stepId = newId();
    const origin: CaptureContext = {
      planningMode: true,
      settingsOpen: false,
      planningDestination: PlanningDestination.Inbox,
      enteringBlock: false,
      activeRouteId: routeId,
      currentStepId: stepId,
      executionMode: ExecutionMode.Normal,
      currentAction: "Keep working from this exact action",
      mainScrollOffset: 184,
      routeEditorScrollOffset: 36,
    };
    const contextLock = new CaptureContextLock();

    contextLock.open(origin);

    expect(contextLock.isOpen).toBe(true);
    expect(contextLock.canChangeUnderlyingContext).toBe(false);
    expect(contextLock.origin).toEqual(origin);
  });

  it("Capture_context_lock_releases_the_origin_only_for_success_or_explicit_cancel", () => {
    const origin: CaptureContext = {
      planningMode: false,
      settingsOpen: false,
      planningDestination: PlanningDestination.Routes,
      enteringBlock: true,
      activeRouteId: newId(),
      currentStepId: newId(),
      executionMode: ExecutionMode.Normal,
      currentAction: "Original action",
      mainScrollOffset: 80,
      routeEditorScrollOffset: 0,
    };
    const contextLock = new CaptureContextLock();
    contextLock.open(origin);

    const restoredAfterSave = contextLock.completeSave();

    expect(restoredAfterSave).toEqual(origin);
    expect(contextLock.isOpen).toBe(false);
    expect(contextLock.canChangeUnderlyingContext).toBe(true);

    contextLock.open(origin);
    const restoredAfterCancel = contextLock.cancel();

    expect(restoredAfterCancel).toEqual(origin);
    expect(contextLock.isOpen).toBe(false);
  });
});