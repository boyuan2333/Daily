import { describe, expect, it } from "vitest";
import { HistoryEventKind, LanguagePreference } from "../../src/domain/types.js";
import { UiText } from "../../src/presentation/ui-text.js";

describe("UiTextTests", () => {
  it("History_kind_labels_follow_the_language_preference", () => {
    expect(UiText.historyKindLabel(LanguagePreference.SimplifiedChinese, HistoryEventKind.StepCompleted)).toBe(
      "完成步骤",
    );
    expect(UiText.historyKindLabel(LanguagePreference.English, HistoryEventKind.StepCompleted)).toBe(
      "Step completed",
    );
    expect(UiText.historyKindLabel(LanguagePreference.SimplifiedChinese, HistoryEventKind.Paused)).toBe("暂停");
  });
});