import type { GuidePresentation } from "@daily/core";
import type { PlanningDestination } from "@daily/core";
import type { InboxFilter } from "@daily/core";
import type { Id } from "@daily/core";
import type {
  ExecutionMode,
  PendingSuggestionGhostSurface,
  PendingSuggestionKind,
  RouteLifecycle,
} from "@daily/core";

export type ShellMode = "guide" | "planning";

export interface RouteListItemDto {
  readonly id: Id;
  readonly title: string;
  readonly lifecycle: RouteLifecycle;
  readonly nextAction: string;
  readonly progressText: string;
  readonly isPaused: boolean;
  readonly isActive: boolean;
  readonly pauseNote: string | null;
}

export interface RouteSectionDto {
  readonly title: string;
  readonly items: readonly RouteListItemDto[];
}

export interface StepDto {
  readonly id: Id;
  readonly position: number;
  readonly action: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly fallbackAction: string | null;
  readonly isCompleted: boolean;
}

export interface GhostItemDto {
  readonly suggestionId: Id;
  readonly kind: PendingSuggestionKind;
  readonly summary: string;
  readonly canAdopt: boolean;
}

export interface GhostSurfaceDto {
  readonly isVisible: boolean;
  readonly items: readonly GhostItemDto[];
}

export interface RouteDetailDto {
  readonly id: Id;
  readonly title: string;
  readonly lifecycle: RouteLifecycle;
  readonly steps: readonly StepDto[];
  readonly currentStepId: Id | null;
  readonly canActivate: boolean;
  readonly canEdit: boolean;
  /** Planning-only; never present on guide. Hidden when AI off. */
  readonly ghost: GhostSurfaceDto;
}

export interface CaptureDto {
  readonly id: Id;
  readonly rawText: string;
  readonly organizedText: string | null;
  readonly displayText: string;
  readonly capturedAt: string;
  readonly isArchived: boolean;
}

export interface DesktopSnapshot {
  readonly shell: "electron-guide-planning";
  readonly step: 6;
  readonly mode: ShellMode;
  readonly statusMessage: string | null;
  readonly statusIsError: boolean;
  readonly captureOpen: boolean;
  readonly aiInterventionEnabled: boolean;
  /** True when a key is stored; never includes the secret itself. */
  readonly apiKeyConfigured: boolean;
  readonly aiKeyStorageAvailable: boolean;
  readonly aiEndpoint: string;
  readonly aiModel: string;
  readonly aiSettingsOpen: boolean;
  readonly aiOffDeviceFields: readonly string[];
  readonly guide: GuidePresentation;
  readonly planning: {
    readonly destination: PlanningDestination;
    readonly selectedRouteId: Id | null;
    readonly selectedCaptureId: Id | null;
    readonly editing: boolean;
    readonly routeSections: readonly RouteSectionDto[];
    readonly routeDetail: RouteDetailDto | null;
    readonly inboxFilter: InboxFilter;
    readonly inbox: readonly CaptureDto[];
  };
  readonly execution: {
    readonly activeRouteId: Id | null;
    readonly currentStepId: Id | null;
    readonly mode: ExecutionMode;
  };
}

export function toGhostSurfaceDto(
  surface: PendingSuggestionGhostSurface,
): GhostSurfaceDto {
  return {
    isVisible: surface.isVisible,
    items: surface.items.map((item) => ({
      suggestionId: item.suggestionId,
      kind: item.kind,
      summary: item.summary,
      canAdopt: item.canAdopt,
    })),
  };
}

export interface StepDraftInput {
  readonly id?: Id;
  readonly action: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly fallbackAction?: string | null;
  readonly isCompleted?: boolean;
}

export interface SaveRouteInput {
  readonly routeId: Id;
  readonly title: string;
  readonly steps: readonly StepDraftInput[];
}

export interface CreateRouteInput {
  readonly title: string;
  readonly steps: readonly StepDraftInput[];
}
