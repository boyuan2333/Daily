import { HistoryEventKind, LanguagePreference } from "../domain/types.js";

export const UiText = {
  isEnglish(preference: LanguagePreference, systemTwoLetter = "zh"): boolean {
    return (
      preference === LanguagePreference.English ||
      (preference === LanguagePreference.FollowSystem && systemTwoLetter.toLowerCase() === "en")
    );
  },

  choose(
    preference: LanguagePreference,
    simplifiedChinese: string,
    english: string,
    systemTwoLetter = "zh",
  ): string {
    return UiText.isEnglish(preference, systemTwoLetter) ? english : simplifiedChinese;
  },

  historyKindLabel(
    preference: LanguagePreference,
    kind: HistoryEventKind,
    systemTwoLetter = "zh",
  ): string {
    switch (kind) {
      case HistoryEventKind.RouteStarted:
        return UiText.choose(preference, "开始路线", "Route started", systemTwoLetter);
      case HistoryEventKind.RouteResumed:
        return UiText.choose(preference, "恢复路线", "Route resumed", systemTwoLetter);
      case HistoryEventKind.StepCompleted:
        return UiText.choose(preference, "完成步骤", "Step completed", systemTwoLetter);
      case HistoryEventKind.RouteCompleted:
        return UiText.choose(preference, "完成路线", "Route completed", systemTwoLetter);
      case HistoryEventKind.Paused:
        return UiText.choose(preference, "暂停", "Paused", systemTwoLetter);
      default:
        return String(kind);
    }
  },
};
