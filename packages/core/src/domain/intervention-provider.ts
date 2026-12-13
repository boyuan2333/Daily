import { InterventionResponseSilent, validateInterventionResponse } from "./intervention-actions.js";
import { InterventionWindow, type InterventionRequest, type InterventionResponse } from "./types.js";

export interface InterventionProvider {
  suggest(request: InterventionRequest): InterventionResponse;
}

export class NoOpInterventionProvider implements InterventionProvider {
  suggest(_request: InterventionRequest): InterventionResponse {
    return InterventionResponseSilent;
  }
}

export function dispatchIntervention(
  aiEnabled: boolean,
  window: InterventionWindow,
  request: InterventionRequest,
  provider: InterventionProvider | null | undefined,
): InterventionResponse {
  if (!aiEnabled || window === InterventionWindow.Silent || provider == null) {
    return InterventionResponseSilent;
  }
  if (request.window !== window) {
    return InterventionResponseSilent;
  }

  let raw: InterventionResponse;
  try {
    raw = provider.suggest(request);
  } catch {
    return InterventionResponseSilent;
  }

  return validateInterventionResponse(window, raw);
}
