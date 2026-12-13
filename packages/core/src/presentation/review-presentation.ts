import type { AppState } from "../domain/models.js";
import type { HistoryEvent } from "../domain/types.js";

export const ReviewPresentation = {
  timeline(state: AppState): HistoryEvent[] {
    return [...state.history].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  },
};
