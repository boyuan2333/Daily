import type { Id } from "./ids.js";

export enum RouteLifecycle {
  Draft = "Draft",
  Active = "Active",
  Paused = "Paused",
  Completed = "Completed",
  Archived = "Archived",
}

export enum ExecutionMode {
  Normal = "Normal",
  Fallback = "Fallback",
  Blocked = "Blocked",
}

export enum LanguagePreference {
  FollowSystem = "FollowSystem",
  SimplifiedChinese = "SimplifiedChinese",
  English = "English",
}

export enum HistoryEventKind {
  RouteStarted = "RouteStarted",
  RouteResumed = "RouteResumed",
  StepCompleted = "StepCompleted",
  RouteCompleted = "RouteCompleted",
  Paused = "Paused",
}

export enum BehavioralEventKind {
  GuideStepShown = "GuideStepShown",
  UnfinishedStepEdited = "UnfinishedStepEdited",
  StepDeferred = "StepDeferred",
}

export enum PendingSuggestionStatus {
  Pending = "Pending",
  Adopted = "Adopted",
  Struck = "Struck",
}

export enum PendingSuggestionKind {
  MicroSplit = "MicroSplit",
  Unblock = "Unblock",
}

export enum InterventionWindow {
  Silent = "Silent",
  ColdStart = "ColdStart",
  Stall = "Stall",
  Closure = "Closure",
}

export enum InterventionActionKind {
  Silent = "Silent",
  MicroSplit = "MicroSplit",
  Unblock = "Unblock",
  Reinforce = "Reinforce",
}

export enum UnblockScaffoldKind {
  Draft = "Draft",
  Template = "Template",
  Reference = "Reference",
}

/** ISO calendar date `YYYY-MM-DD` (C# DateOnly). */
export type DateOnly = string;
/** ISO time `HH:mm:ss` (C# TimeOnly). */
export type TimeOnly = string;

export interface Project {
  readonly id: Id;
  readonly name: string;
}

export interface TaskFlowStep {
  readonly id: Id;
  readonly position: number;
  readonly action: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly fallbackAction: string | null;
}

export interface TaskFlow {
  readonly id: Id;
  readonly title: string;
  readonly steps: readonly TaskFlowStep[];
  readonly projectId: Id | null;
}

export interface Step {
  readonly id: Id;
  readonly position: number;
  readonly action: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly fallbackAction: string | null;
  readonly isCompleted: boolean;
  readonly plannedDate: DateOnly | null;
  readonly plannedTime: TimeOnly | null;
}

export interface Route {
  readonly id: Id;
  readonly title: string;
  readonly steps: readonly Step[];
  readonly lifecycle: RouteLifecycle;
  readonly projectId: Id | null;
  readonly sourceTaskFlowId: Id | null;
  readonly lifecycleBeforeArchive: RouteLifecycle | null;
}

export interface ExecutionSnapshot {
  readonly id: Id;
  readonly routeId: Id;
  readonly stepId: Id;
  readonly currentAction: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly fallbackAction: string | null;
  readonly pausedAt: Date;
  readonly note: string | null;
}

export interface CaptureEntry {
  readonly id: Id;
  readonly rawText: string;
  readonly capturedAt: Date;
  readonly isArchived: boolean;
  readonly organizedText: string | null;
}

export interface HistoryEvent {
  readonly id: Id;
  readonly kind: HistoryEventKind;
  readonly routeId: Id;
  readonly stepId: Id | null;
  readonly summary: string;
  readonly occurredAt: Date;
}

export interface ExecutionState {
  readonly activeRouteId: Id | null;
  readonly currentStepId: Id | null;
  readonly mode: ExecutionMode;
}

export interface BehavioralEvent {
  readonly id: Id;
  readonly kind: BehavioralEventKind;
  readonly routeId: Id;
  readonly stepId: Id;
  readonly occurredAt: Date;
}

export interface PendingSuggestion {
  readonly id: Id;
  readonly routeId: Id;
  readonly stepId: Id | null;
  readonly kind: PendingSuggestionKind;
  readonly status: PendingSuggestionStatus;
  readonly payloadJson: string;
  readonly createdAt: Date;
}

export interface MicroSplitCandidate {
  readonly actionText: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly isFiveMinuteStarter: boolean;
}

export interface MicroSplitPayload {
  readonly candidates: readonly MicroSplitCandidate[];
}

export interface UnblockPayload {
  readonly scaffoldKind: UnblockScaffoldKind;
  readonly title: string;
  readonly body: string;
}

export interface ReinforcePayload {
  readonly completedActionSummary: string;
  readonly progressDelta: string;
}

export interface InterventionResponse {
  readonly action: InterventionActionKind;
  readonly microSplit: MicroSplitPayload | null;
  readonly unblock: UnblockPayload | null;
  readonly reinforce: ReinforcePayload | null;
}

export interface InterventionTelemetry {
  readonly minutesSinceLastCompletion: number | null;
  readonly pauseOrDeferCountOnCurrentStep: number;
  readonly editsSinceLastCompletionOnCurrentStep: number;
  readonly recentCompletionCount: number;
}

export interface InterventionTaskContext {
  readonly routeTitle: string;
  readonly stepIndex: number;
  readonly stepCount: number;
  readonly actionText: string;
  readonly completionStandard: string;
  readonly doNotDo: string;
  readonly fallbackAction: string | null;
  readonly justCompletedActionText: string | null;
  readonly captureRawText: string | null;
}

export interface InterventionRequest {
  readonly schemaVersion: number;
  readonly window: InterventionWindow;
  readonly telemetry: InterventionTelemetry;
  readonly taskContext: InterventionTaskContext;
}

export interface InterventionThresholds {
  readonly stallMinutes: number;
  readonly stallEditCount: number;
  readonly stallPauseCount: number;
  readonly closureMinutes: number;
  readonly coldStartActionMaxLength: number;
}

export interface InterventionRoutingInput {
  readonly hasActiveRoute: boolean;
  readonly stepHasStarted: boolean;
  readonly actionText: string;
  readonly completionStandard: string;
  readonly minutesSinceLastCompletion: number | null;
  readonly editsSinceLastCompletionOnCurrentStep: number;
  readonly pauseCountOnCurrentStep: number;
  readonly justCompletedAt: Date | null;
  readonly justCompletedStepId: Id | null;
  readonly currentStepId: Id | null;
  readonly now: Date;
}
