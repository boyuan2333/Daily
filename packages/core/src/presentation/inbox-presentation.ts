import type { CaptureEntry } from "../domain/types.js";

export enum InboxFilter {
  All = "All",
  Unorganized = "Unorganized",
  Organized = "Organized",
}

function contains(value: string | null | undefined, query: string): boolean {
  return value?.toLowerCase().includes(query.toLowerCase()) === true;
}

export const InboxPresentation = {
  filter(
    captures: Iterable<CaptureEntry>,
    filter: InboxFilter,
    query: string | null | undefined,
  ): CaptureEntry[] {
    const normalized = query?.trim();
    return [...captures]
      .filter((capture) => !capture.isArchived)
      .filter((capture) => {
        switch (filter) {
          case InboxFilter.Unorganized:
            return !capture.organizedText?.trim();
          case InboxFilter.Organized:
            return !!capture.organizedText?.trim();
          default:
            return true;
        }
      })
      .filter(
        (capture) =>
          !normalized ||
          contains(capture.rawText, normalized) ||
          contains(capture.organizedText, normalized),
      )
      .sort((a, b) => b.capturedAt.getTime() - a.capturedAt.getTime());
  },

  displayText(capture: CaptureEntry): string {
    return !capture.organizedText?.trim() ? capture.rawText : capture.organizedText;
  },
};
