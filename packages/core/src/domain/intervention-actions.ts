import {
  InterventionActionKind,
  InterventionWindow,
  type InterventionResponse,
  type MicroSplitPayload,
  type ReinforcePayload,
  type UnblockPayload,
} from "./types.js";

export const InterventionResponseSilent: InterventionResponse = {
  action: InterventionActionKind.Silent,
  microSplit: null,
  unblock: null,
  reinforce: null,
};

function hasNoPayload(candidate: InterventionResponse): boolean {
  return candidate.microSplit == null && candidate.unblock == null && candidate.reinforce == null;
}

function isValidMicroSplit(payload: MicroSplitPayload | null | undefined): boolean {
  if (!payload?.candidates || payload.candidates.length < 1 || payload.candidates.length > 3) {
    return false;
  }
  if (payload.candidates.filter((item) => item.isFiveMinuteStarter).length !== 1) {
    return false;
  }
  return payload.candidates.every(
    (item) =>
      !!item.actionText?.trim() &&
      item.actionText.length <= 120 &&
      !!item.completionStandard?.trim() &&
      item.completionStandard.length <= 200 &&
      item.doNotDo != null &&
      item.doNotDo.length <= 200,
  );
}

function isValidUnblock(payload: UnblockPayload | null | undefined): boolean {
  return (
    payload != null &&
    !!payload.title?.trim() &&
    payload.title.length <= 80 &&
    !!payload.body?.trim() &&
    payload.body.length <= 2000
  );
}

function isValidReinforce(payload: ReinforcePayload | null | undefined): boolean {
  if (
    payload == null ||
    !payload.completedActionSummary?.trim() ||
    payload.completedActionSummary.length > 120 ||
    !payload.progressDelta?.trim() ||
    payload.progressDelta.length > 40
  ) {
    return false;
  }
  const banned = ["积分", "分数", "连续打卡", "streak", "score", "路线菜单"];
  const haystack = payload.completedActionSummary + payload.progressDelta;
  return banned.every((token) => !haystack.toLowerCase().includes(token.toLowerCase()));
}

export function validateInterventionResponse(
  window: InterventionWindow,
  candidate: InterventionResponse | null | undefined,
): InterventionResponse {
  if (candidate == null) {
    return InterventionResponseSilent;
  }

  switch (candidate.action) {
    case InterventionActionKind.Silent:
      return hasNoPayload(candidate) ? InterventionResponseSilent : InterventionResponseSilent;
    case InterventionActionKind.MicroSplit:
      return (window === InterventionWindow.ColdStart || window === InterventionWindow.Stall) &&
        isValidMicroSplit(candidate.microSplit) &&
        candidate.unblock == null &&
        candidate.reinforce == null
        ? candidate
        : InterventionResponseSilent;
    case InterventionActionKind.Unblock:
      return window === InterventionWindow.Stall &&
        isValidUnblock(candidate.unblock) &&
        candidate.microSplit == null &&
        candidate.reinforce == null
        ? candidate
        : InterventionResponseSilent;
    case InterventionActionKind.Reinforce:
      return window === InterventionWindow.Closure &&
        isValidReinforce(candidate.reinforce) &&
        candidate.microSplit == null &&
        candidate.unblock == null
        ? candidate
        : InterventionResponseSilent;
    default:
      return InterventionResponseSilent;
  }
}

export function makeInterventionResponse(
  action: InterventionActionKind,
  extras: Partial<
    Pick<InterventionResponse, "microSplit" | "unblock" | "reinforce">
  > = {},
): InterventionResponse {
  return {
    action,
    microSplit: extras.microSplit ?? null,
    unblock: extras.unblock ?? null,
    reinforce: extras.reinforce ?? null,
  };
}
