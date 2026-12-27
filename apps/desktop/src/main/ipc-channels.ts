/** Narrow IPC surface: renderer talks only to DesktopAppController / ExecutionSession. */
export const IpcChannels = {
  getSnapshot: "daily:getSnapshot",
  invoke: "daily:invoke",
} as const;

export type DesktopCommand =
  | { type: "setMode"; mode: "guide" | "planning" }
  | { type: "setPlanningDestination"; destination: "Routes" | "Inbox" }
  | { type: "setInboxFilter"; filter: "All" | "Unorganized" | "Organized" }
  | { type: "selectRoute"; routeId: string }
  | { type: "selectCapture"; captureId: string }
  | { type: "completeCurrentStep" }
  | { type: "pause"; note?: string | null }
  | { type: "startFallback" }
  | { type: "completeFallback" }
  | { type: "returnFromBlocked" }
  | { type: "openCapture" }
  | { type: "cancelCapture" }
  | { type: "submitCapture"; rawText: string }
  | { type: "activateSelectedRoute"; note?: string | null }
  | { type: "beginEditRoute" }
  | { type: "cancelEditRoute" }
  | {
      type: "saveRoute";
      routeId: string;
      title: string;
      steps: Array<{
        id?: string;
        action: string;
        completionStandard: string;
        doNotDo: string;
        fallbackAction?: string | null;
        isCompleted?: boolean;
      }>;
    }
  | { type: "splitStep"; routeId: string; stepId: string }
  | { type: "moveStep"; routeId: string; stepId: string; direction: "up" | "down" }
  | { type: "reorderStep"; routeId: string; stepId: string; toIndex: number }
  | {
      type: "createRoute";
      title: string;
      steps: Array<{
        action: string;
        completionStandard: string;
        doNotDo: string;
        fallbackAction?: string | null;
      }>;
    }
  | { type: "seedDemo" }
  | { type: "seedGhostDemo" }
  | { type: "setAiInterventionEnabled"; enabled: boolean }
  | { type: "adoptPendingSuggestion"; suggestionId: string }
  | { type: "strikePendingSuggestion"; suggestionId: string }
  | { type: "openAiSettings" }
  | { type: "closeAiSettings" }
  | { type: "saveApiKey"; apiKey: string }
  | { type: "clearApiKey" }
  | { type: "saveAiProviderConfig"; endpoint: string; model: string }
  | { type: "preparePlanningSuggestions" }
  | { type: "clearStatus" };
