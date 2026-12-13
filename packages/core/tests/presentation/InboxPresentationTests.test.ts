import { describe, expect, it } from "vitest";
import { newId } from "../../src/domain/ids.js";
import type { CaptureEntry } from "../../src/domain/types.js";
import { InboxFilter, InboxPresentation } from "../../src/presentation/inbox-presentation.js";

describe("InboxPresentationTests", () => {
  it("Ui006_inbox_filter_searches_both_texts_and_excludes_archived_entries", () => {
    const captures: CaptureEntry[] = [
      {
        id: newId(),
        rawText: "raw meeting note",
        capturedAt: new Date(),
        isArchived: false,
        organizedText: "整理后的项目会议",
      },
      {
        id: newId(),
        rawText: "unorganized idea",
        capturedAt: new Date(Date.now() - 60_000),
        isArchived: false,
        organizedText: null,
      },
      {
        id: newId(),
        rawText: "archived raw",
        capturedAt: new Date(Date.now() - 120_000),
        isArchived: true,
        organizedText: "archived organized",
      },
    ];

    const organized = InboxPresentation.filter(captures, InboxFilter.Organized, "会议");
    const unorganized = InboxPresentation.filter(captures, InboxFilter.Unorganized, null);
    const rawSearch = InboxPresentation.filter(captures, InboxFilter.All, "meeting");

    expect(organized).toHaveLength(1);
    expect(organized[0]!.id).toBe(captures[0]!.id);
    expect(unorganized).toHaveLength(1);
    expect(unorganized[0]!.id).toBe(captures[1]!.id);
    expect(rawSearch).toHaveLength(1);
    expect(rawSearch[0]!.id).toBe(captures[0]!.id);
    expect(InboxPresentation.displayText(captures[0]!)).toBe("整理后的项目会议");
  });
});