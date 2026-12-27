import {
  InterventionActionKind,
  InterventionResponseSilent,
  UnblockScaffoldKind,
  makeInterventionResponse,
  type InterventionResponse,
} from "@daily/core";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() ?? trimmed;
}

function mapAction(raw: unknown): InterventionActionKind | null {
  const value = String(raw ?? "").trim();
  switch (value) {
    case "SILENT":
    case InterventionActionKind.Silent:
      return InterventionActionKind.Silent;
    case "MICRO_SPLIT":
    case InterventionActionKind.MicroSplit:
      return InterventionActionKind.MicroSplit;
    case "UNBLOCK":
    case InterventionActionKind.Unblock:
      return InterventionActionKind.Unblock;
    case "REINFORCE":
    case InterventionActionKind.Reinforce:
      return InterventionActionKind.Reinforce;
    default:
      return null;
  }
}

function mapScaffold(raw: unknown): UnblockScaffoldKind {
  const value = String(raw ?? "").trim().toLowerCase();
  if (value === "template") {
    return UnblockScaffoldKind.Template;
  }
  if (value === "reference") {
    return UnblockScaffoldKind.Reference;
  }
  return UnblockScaffoldKind.Draft;
}

export function parseInterventionResponseJson(raw: unknown): InterventionResponse {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(stripFences(raw)) as unknown;
    } catch {
      return InterventionResponseSilent;
    }
  }
  const record = asRecord(value);
  if (!record) {
    return InterventionResponseSilent;
  }
  const action = mapAction(record.action);
  if (action == null) {
    return InterventionResponseSilent;
  }
  if (action === InterventionActionKind.Silent) {
    return InterventionResponseSilent;
  }
  if (action === InterventionActionKind.MicroSplit) {
    const payload = asRecord(record.microSplit) ?? asRecord(record.MicroSplit);
    const candidatesRaw = payload?.candidates ?? payload?.Candidates;
    if (!Array.isArray(candidatesRaw)) {
      return InterventionResponseSilent;
    }
    return makeInterventionResponse(InterventionActionKind.MicroSplit, {
      microSplit: {
        candidates: candidatesRaw.map((item) => {
          const row = asRecord(item) ?? {};
          return {
            actionText: String(row.actionText ?? row.ActionText ?? ""),
            completionStandard: String(row.completionStandard ?? row.CompletionStandard ?? ""),
            doNotDo: String(row.doNotDo ?? row.DoNotDo ?? ""),
            isFiveMinuteStarter: Boolean(row.isFiveMinuteStarter ?? row.IsFiveMinuteStarter ?? false),
          };
        }),
      },
    });
  }
  if (action === InterventionActionKind.Unblock) {
    const payload = asRecord(record.unblock) ?? asRecord(record.Unblock);
    if (!payload) {
      return InterventionResponseSilent;
    }
    return makeInterventionResponse(InterventionActionKind.Unblock, {
      unblock: {
        scaffoldKind: mapScaffold(payload.scaffoldKind ?? payload.ScaffoldKind),
        title: String(payload.title ?? payload.Title ?? ""),
        body: String(payload.body ?? payload.Body ?? ""),
      },
    });
  }
  const payload = asRecord(record.reinforce) ?? asRecord(record.Reinforce);
  if (!payload) {
    return InterventionResponseSilent;
  }
  return makeInterventionResponse(InterventionActionKind.Reinforce, {
    reinforce: {
      completedActionSummary: String(
        payload.completedActionSummary ?? payload.CompletedActionSummary ?? "",
      ),
      progressDelta: String(payload.progressDelta ?? payload.ProgressDelta ?? ""),
    },
  });
}

export function extractChatCompletionContent(body: unknown): string | null {
  const record = asRecord(body);
  const choices = record?.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }
  const first = asRecord(choices[0]);
  const message = asRecord(first?.message);
  const content = message?.content;
  return typeof content === "string" && content.trim() ? content : null;
}
