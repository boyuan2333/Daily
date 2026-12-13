import type { Id } from "../domain/ids.js";
import { ExecutionMode } from "../domain/types.js";
import type { PlanningDestination } from "./planning-types.js";

export interface CaptureContext {
  readonly planningMode: boolean;
  readonly settingsOpen: boolean;
  readonly planningDestination: PlanningDestination;
  readonly enteringBlock: boolean;
  readonly activeRouteId: Id | null;
  readonly currentStepId: Id | null;
  readonly executionMode: ExecutionMode;
  readonly currentAction: string | null;
  readonly mainScrollOffset: number;
  readonly routeEditorScrollOffset: number;
}

export class CaptureContextLock {
  origin: CaptureContext | null = null;

  get isOpen(): boolean {
    return this.origin != null;
  }

  get canChangeUnderlyingContext(): boolean {
    return !this.isOpen;
  }

  open(origin: CaptureContext): void {
    if (origin == null) {
      throw new Error("Value cannot be null.");
    }
    if (this.isOpen) {
      throw new Error("Capture is already open.");
    }
    this.origin = origin;
  }

  completeSave(): CaptureContext {
    return this.release();
  }

  cancel(): CaptureContext {
    return this.release();
  }

  private release(): CaptureContext {
    const origin = this.origin;
    if (!origin) {
      throw new Error("Capture is not open.");
    }
    this.origin = null;
    return origin;
  }
}
