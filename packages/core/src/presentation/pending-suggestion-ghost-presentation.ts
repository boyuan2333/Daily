import { createStep } from "../domain/models.js";
import {
  PendingSuggestionKind,
  PendingSuggestionStatus,
  UnblockScaffoldKind,
  type MicroSplitCandidate,
  type MicroSplitPayload,
  type PendingSuggestion,
  type Step,
  type UnblockPayload,
} from "../domain/types.js";
import type { AppState } from "../domain/models.js";
import type { Id } from "../domain/ids.js";

/** Read-only ghost item for planning route detail. Does not mutate execution. */
export interface PendingSuggestionGhostItem {
  readonly suggestionId: Id;
  readonly kind: PendingSuggestionKind;
  readonly summary: string;
  readonly canAdopt: boolean;
}

/** Single ghost surface on planning route detail (hidden when AI off or empty). */
export interface PendingSuggestionGhostSurface {
  readonly isVisible: boolean;
  readonly items: readonly PendingSuggestionGhostItem[];
}

export const HiddenGhostSurface: PendingSuggestionGhostSurface = Object.freeze({
  isVisible: false,
  items: Object.freeze([]) as readonly PendingSuggestionGhostItem[],
});

/**
 * Planning-only pending-suggestion (ghost) presentation.
 * Mirrors C# PendingSuggestionGhostPresentation behaviour for roadmap §6 / step 5.
 */
export const PendingSuggestionGhostPresentation = {
  forRoute(state: AppState, routeId: Id): PendingSuggestionGhostSurface {
    if (!state.aiInterventionEnabled) {
      return HiddenGhostSurface;
    }

    const items = state.pendingSuggestions
      .filter(
        (item) =>
          item.routeId === routeId && item.status === PendingSuggestionStatus.Pending,
      )
      .slice()
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(describe);

    return items.length === 0
      ? HiddenGhostSurface
      : { isVisible: true, items };
  },

  /** Build unfinished steps from a micro-split payload; does not touch AppState. */
  stepsToAdopt(suggestion: PendingSuggestion): Step[] {
    if (suggestion.kind !== PendingSuggestionKind.MicroSplit) {
      throw new Error("Only a micro-split suggestion can be adopted into steps.");
    }

    const payload = parseMicroSplitPayload(suggestion.payloadJson);
    if (!payload || payload.candidates.length === 0) {
      throw new Error("The micro-split payload has no candidates.");
    }

    return payload.candidates.map((candidate) =>
      createStep(
        candidate.actionText,
        candidate.completionStandard,
        candidate.doNotDo ?? "",
      ),
    );
  },
};

function describe(suggestion: PendingSuggestion): PendingSuggestionGhostItem {
  return {
    suggestionId: suggestion.id,
    kind: suggestion.kind,
    summary: summarize(suggestion),
    canAdopt: suggestion.kind === PendingSuggestionKind.MicroSplit,
  };
}

function summarize(suggestion: PendingSuggestion): string {
  try {
    switch (suggestion.kind) {
      case PendingSuggestionKind.MicroSplit:
        return summarizeMicroSplit(suggestion.payloadJson);
      case PendingSuggestionKind.Unblock:
        return summarizeUnblock(suggestion.payloadJson);
      default:
        return String(suggestion.kind);
    }
  } catch {
    return String(suggestion.kind);
  }
}

function summarizeMicroSplit(payloadJson: string): string {
  const payload = parseMicroSplitPayload(payloadJson);
  if (!payload || payload.candidates.length === 0) {
    return "MICRO_SPLIT";
  }
  return payload.candidates.map((c) => c.actionText.trim()).join(" · ");
}

function summarizeUnblock(payloadJson: string): string {
  const payload = parseUnblockPayload(payloadJson);
  if (!payload || !payload.title.trim()) {
    return "UNBLOCK";
  }
  return payload.title.trim();
}

function parseMicroSplitPayload(payloadJson: string): MicroSplitPayload | null {
  const raw = JSON.parse(payloadJson) as unknown;
  if (raw == null || typeof raw !== "object") {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const candidatesRaw = record.candidates ?? record.Candidates;
  if (!Array.isArray(candidatesRaw)) {
    return null;
  }
  const candidates: MicroSplitCandidate[] = candidatesRaw.map((item) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      actionText: String(row.actionText ?? row.ActionText ?? ""),
      completionStandard: String(row.completionStandard ?? row.CompletionStandard ?? ""),
      doNotDo: String(row.doNotDo ?? row.DoNotDo ?? ""),
      isFiveMinuteStarter: Boolean(row.isFiveMinuteStarter ?? row.IsFiveMinuteStarter ?? false),
    };
  });
  return { candidates };
}

function parseUnblockPayload(payloadJson: string): UnblockPayload | null {
  const raw = JSON.parse(payloadJson) as unknown;
  if (raw == null || typeof raw !== "object") {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const scaffoldRaw = String(record.scaffoldKind ?? record.ScaffoldKind ?? UnblockScaffoldKind.Draft);
  const scaffoldKind = Object.values(UnblockScaffoldKind).includes(
    scaffoldRaw as UnblockScaffoldKind,
  )
    ? (scaffoldRaw as UnblockScaffoldKind)
    : UnblockScaffoldKind.Draft;
  return {
    scaffoldKind,
    title: String(record.title ?? record.Title ?? ""),
    body: String(record.body ?? record.Body ?? ""),
  };
}
