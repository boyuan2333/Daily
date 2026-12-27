import { BehavioralEventKind, HistoryEventKind, type BehavioralEvent, type HistoryEvent } from "./types.js";
import type { Id } from "./ids.js";

export const BehavioralTelemetry = {
  minutesSinceLastCompletion(history: readonly HistoryEvent[], now: Date): number | null {
    const last = [...history]
      .filter((item) => item.kind === HistoryEventKind.StepCompleted)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
    if (!last) {
      return null;
    }
    const minutes = Math.floor((now.getTime() - last.occurredAt.getTime()) / 60_000);
    return minutes < 0 ? 0 : minutes;
  },

  editsSinceLastCompletionOnStep(
    events: readonly BehavioralEvent[],
    history: readonly HistoryEvent[],
    stepId: Id,
  ): number {
    const lastCompletionOnStep = [...history]
      .filter((item) => item.kind === HistoryEventKind.StepCompleted && item.stepId === stepId)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0]?.occurredAt;

    const since =
      lastCompletionOnStep ??
      [...history]
        .filter((item) => item.kind === HistoryEventKind.StepCompleted)
        .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0]?.occurredAt ??
      null;
    // Date(NEG_INFINITY).getTime() is NaN; treat "never completed" as open-ended.
    const sinceMs = since == null ? Number.NEGATIVE_INFINITY : since.getTime();
    const floor = Number.isFinite(sinceMs) ? sinceMs : Number.NEGATIVE_INFINITY;

    return events.filter(
      (item) =>
        item.kind === BehavioralEventKind.UnfinishedStepEdited &&
        item.stepId === stepId &&
        item.occurredAt.getTime() > floor,
    ).length;
  },

  recentCompletionCount(history: readonly HistoryEvent[], now: Date, windowMs: number): number {
    if (windowMs < 0) {
      throw new RangeError("window");
    }
    const from = now.getTime() - windowMs;
    return history.filter(
      (item) =>
        item.kind === HistoryEventKind.StepCompleted &&
        item.occurredAt.getTime() >= from &&
        item.occurredAt.getTime() <= now.getTime(),
    ).length;
  },
};
