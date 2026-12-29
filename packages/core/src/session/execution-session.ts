import { AppState } from "../domain/models.js";
import { StateTransitions } from "../domain/state-transitions.js";
import {
  LanguagePreference,
  PendingSuggestionKind,
  type Route,
  type Step,
} from "../domain/types.js";
import type { Id } from "../domain/ids.js";
import type { StateStore } from "../persistence/state-store.js";

/**
 * Unique write facade. Memory state updates only after the store confirms save.
 */
export class ExecutionSession {
  private gate: Promise<void> = Promise.resolve();
  state: AppState = AppState.create();

  constructor(private readonly store: StateStore) {}

  private async withGate<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.gate;
    let release!: () => void;
    this.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  load(): Promise<AppState> {
    return this.withGate(async () => {
      this.state = await this.store.load();
      return this.state;
    });
  }

  private commit(transition: (state: AppState) => AppState): Promise<void> {
    return this.withGate(async () => {
      const candidate = transition(this.state);
      await this.store.save(candidate);
      this.state = candidate;
    });
  }

  capture(rawText: string, now: Date = new Date()): Promise<void> {
    return this.commit((state) => StateTransitions.capture(state, rawText, now));
  }

  organizeCapture(captureId: Id, organizedText: string | null): Promise<void> {
    return this.commit((state) => StateTransitions.organizeCapture(state, captureId, organizedText));
  }

  setLanguagePreference(preference: LanguagePreference): Promise<void> {
    return this.commit((state) => StateTransitions.setLanguagePreference(state, preference));
  }

  pause(note: string | null = null, now: Date = new Date()): Promise<void> {
    return this.commit((state) => StateTransitions.pause(state, now, note));
  }

  recordBlockAndPause(blockDescription: string, now: Date = new Date()): Promise<void> {
    return this.commit((state) => StateTransitions.recordBlockAndPause(state, blockDescription, now));
  }

  returnFromBlocked(): Promise<void> {
    return this.commit(StateTransitions.returnFromBlocked);
  }

  startFallback(): Promise<void> {
    return this.commit(StateTransitions.startFallback);
  }

  completeFallback(): Promise<void> {
    return this.commit(StateTransitions.completeFallback);
  }

  completeCurrentStep(now: Date = new Date()): Promise<void> {
    return this.commit((state) => StateTransitions.completeCurrentStep(state, now));
  }

  addRoute(route: Route, projectName: string | null = null): Promise<void> {
    return this.commit((state) =>
      StateTransitions.setRouteProject(StateTransitions.addRoute(state, route), route.id, projectName),
    );
  }

  updateRoute(
    routeId: Id,
    title: string,
    steps: readonly Step[],
    projectName: string | null = null,
    now: Date = new Date(),
  ): Promise<void> {
    return this.commit((state) => {
      const before = state.route(routeId);
      let updated = StateTransitions.setRouteProject(
        StateTransitions.updateRoute(state, routeId, title, steps),
        routeId,
        projectName,
      );
      for (const step of steps.filter((item) => !item.isCompleted)) {
        const prior = before.steps.find((item) => item.id === step.id);
        if (
          !prior ||
          prior.action !== step.action ||
          prior.completionStandard !== step.completionStandard ||
          prior.doNotDo !== step.doNotDo ||
          prior.fallbackAction !== step.fallbackAction
        ) {
          updated = StateTransitions.recordUnfinishedStepEdited(updated, routeId, step.id, now);
        }
      }
      return updated;
    });
  }

  recordGuideStepShown(routeId: Id, stepId: Id, now: Date = new Date()): Promise<void> {
    return this.commit((state) => StateTransitions.recordGuideStepShown(state, routeId, stepId, now));
  }

  setAiInterventionEnabled(enabled: boolean): Promise<void> {
    return this.commit((state) => StateTransitions.setAiInterventionEnabled(state, enabled));
  }

  createPendingSuggestion(
    routeId: Id,
    stepId: Id | null,
    kind: PendingSuggestionKind,
    payloadJson: string,
    now: Date = new Date(),
    /** Runs inside the write gate against the latest state; throw to refuse. */
    guard?: (state: AppState) => void,
  ): Promise<void> {
    return this.commit((state) => {
      guard?.(state);
      return StateTransitions.createPendingSuggestion(state, routeId, stepId, kind, payloadJson, now);
    });
  }

  strikePendingSuggestion(suggestionId: Id): Promise<void> {
    return this.commit((state) => StateTransitions.strikePendingSuggestion(state, suggestionId));
  }

  adoptMicroSplitSuggestion(suggestionId: Id, stepsToInsert: readonly Step[]): Promise<void> {
    return this.commit((state) =>
      StateTransitions.adoptMicroSplitSuggestion(state, suggestionId, stepsToInsert),
    );
  }

  createTaskFlowFromRoute(routeId: Id, title: string): Promise<void> {
    return this.commit((state) => StateTransitions.createTaskFlowFromRoute(state, routeId, title));
  }

  startTaskFlow(taskFlowId: Id, note: string | null = null, now: Date = new Date()): Promise<void> {
    return this.commit((state) => StateTransitions.startTaskFlow(state, taskFlowId, now, note));
  }

  archiveRoute(routeId: Id): Promise<void> {
    return this.commit((state) => StateTransitions.archiveRoute(state, routeId));
  }

  restoreArchivedRoute(routeId: Id): Promise<void> {
    return this.commit((state) => StateTransitions.restoreArchivedRoute(state, routeId));
  }

  archiveCapture(captureId: Id): Promise<void> {
    return this.commit((state) => StateTransitions.archiveCapture(state, captureId));
  }

  restoreArchivedCapture(captureId: Id): Promise<void> {
    return this.commit((state) => StateTransitions.restoreArchivedCapture(state, captureId));
  }

  convertCaptureToRoute(captureId: Id, route: Route, projectName: string | null = null): Promise<void> {
    return this.commit((state) =>
      StateTransitions.setRouteProject(
        StateTransitions.convertCaptureToRoute(state, captureId, route),
        route.id,
        projectName,
      ),
    );
  }

  activateRoute(routeId: Id, note: string | null = null, now: Date = new Date()): Promise<void> {
    return this.commit((state) =>
      state.execution.activeRouteId === routeId
        ? StateTransitions.selectActiveRoute(state, routeId)
        : StateTransitions.selectActiveRouteAt(state, routeId, now, note),
    );
  }
}
