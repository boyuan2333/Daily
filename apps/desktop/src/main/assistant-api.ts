import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import {
  InterventionActionKind,
  InterventionWindow,
  makeInterventionResponse,
  PendingSuggestionKind,
  UnblockScaffoldKind,
  validateInterventionResponse,
  type MicroSplitCandidate,
} from "@daily/core";
import type { AssistantHost, AssistantRefusal, AssistantSuggestion } from "./assistant-host.js";

export const AssistantApiHost = "127.0.0.1";
export const AssistantApiConnectionFile = "assistant-api.json";
const MaxBodyBytes = 16 * 1024;

export interface AssistantApi {
  readonly address: string;
  readonly port: number;
  readonly connectionFile: string;
  close(): Promise<void>;
}

export interface AssistantApiOptions {
  readonly host: AssistantHost;
  readonly connectionDir: string;
  readonly port?: number;
}

type JsonObject = Record<string, unknown>;

function exactObject(value: unknown, keys: readonly string[]): JsonObject | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => Object.hasOwn(value, key))
    ? (value as JsonObject)
    : null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function parseCandidate(value: unknown): MicroSplitCandidate | null {
  const row = exactObject(value, ["actionText", "completionStandard", "doNotDo", "isFiveMinuteStarter"]);
  if (
    !row ||
    !isString(row.actionText) ||
    !isString(row.completionStandard) ||
    !isString(row.doNotDo) ||
    typeof row.isFiveMinuteStarter !== "boolean"
  ) {
    return null;
  }
  return {
    actionText: row.actionText,
    completionStandard: row.completionStandard,
    doNotDo: row.doNotDo,
    isFiveMinuteStarter: row.isFiveMinuteStarter,
  };
}

function isScaffoldKind(value: unknown): value is UnblockScaffoldKind {
  return Object.values(UnblockScaffoldKind).some((kind) => kind === value);
}

/** Strict boundary parse; payload limits come from the shared intervention validator. */
export function parseAssistantSuggestion(value: unknown): AssistantSuggestion | null {
  const body = exactObject(value, ["routeId", "stepId", "kind", "payload"]);
  if (!body || !isString(body.routeId) || !body.routeId || !isString(body.stepId) || !body.stepId) {
    return null;
  }
  const target = { routeId: body.routeId, stepId: body.stepId };

  if (body.kind === PendingSuggestionKind.MicroSplit) {
    const payload = exactObject(body.payload, ["candidates"]);
    if (!payload || !Array.isArray(payload.candidates)) {
      return null;
    }
    const candidates = payload.candidates.map(parseCandidate);
    if (candidates.some((item) => item == null)) {
      return null;
    }
    const microSplit = { candidates: candidates as MicroSplitCandidate[] };
    const checked = validateInterventionResponse(
      InterventionWindow.Stall,
      makeInterventionResponse(InterventionActionKind.MicroSplit, { microSplit }),
    );
    return checked.microSplit
      ? { ...target, kind: PendingSuggestionKind.MicroSplit, payload: microSplit }
      : null;
  }

  if (body.kind === PendingSuggestionKind.Unblock) {
    const payload = exactObject(body.payload, ["scaffoldKind", "title", "body"]);
    if (!payload || !isScaffoldKind(payload.scaffoldKind) || !isString(payload.title) || !isString(payload.body)) {
      return null;
    }
    const unblock = { scaffoldKind: payload.scaffoldKind, title: payload.title, body: payload.body };
    const checked = validateInterventionResponse(
      InterventionWindow.Stall,
      makeInterventionResponse(InterventionActionKind.Unblock, { unblock }),
    );
    return checked.unblock ? { ...target, kind: PendingSuggestionKind.Unblock, payload: unblock } : null;
  }

  return null;
}

const RefusalStatus: Record<AssistantRefusal, number> = {
  ai_disabled: 403,
  not_current_step: 409,
  suggestion_exists: 409,
  persist_failed: 500,
};

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function reply(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(JSON.stringify(body));
}

function refuse(res: ServerResponse, status: number, error: string): void {
  reply(res, status, { error });
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const onData = (chunk: Buffer) => {
      size += chunk.length;
      if (size > MaxBodyBytes) {
        req.off("data", onData);
        req.pause();
        resolve(null);
        return;
      }
      chunks.push(chunk);
    };
    req.on("data", onData);
    req.once("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.once("error", reject);
  });
}

function isLocalRequest(req: IncomingMessage, port: number): boolean {
  const hostHeader = req.headers.host;
  return (
    req.socket.remoteAddress === AssistantApiHost &&
    req.headers.origin === undefined &&
    (hostHeader === `${AssistantApiHost}:${port}` || hostHeader === `localhost:${port}`)
  );
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  host: AssistantHost,
  expectedAuth: Buffer,
  port: number,
): Promise<void> {
  if (!isLocalRequest(req, port)) {
    refuse(res, 403, "forbidden");
    return;
  }
  if (!timingSafeEqual(digest(req.headers.authorization ?? ""), expectedAuth)) {
    refuse(res, 401, "unauthorized");
    return;
  }

  if (req.method === "GET" && req.url === "/v1/current") {
    reply(res, 200, host.readCurrent());
    return;
  }

  if (req.method === "POST" && req.url === "/v1/suggestions") {
    const contentType = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
    if (contentType !== "application/json") {
      refuse(res, 415, "unsupported_media_type");
      return;
    }
    const raw = await readBody(req);
    if (raw == null) {
      res.setHeader("connection", "close");
      refuse(res, 413, "payload_too_large");
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      refuse(res, 400, "invalid_json");
      return;
    }
    const submission = parseAssistantSuggestion(parsed);
    if (!submission) {
      refuse(res, 400, "invalid_suggestion");
      return;
    }
    const result = await host.submitSuggestion(submission);
    if (result.ok) {
      reply(res, 201, { status: "pending" });
    } else {
      refuse(res, RefusalStatus[result.reason], result.reason);
    }
    return;
  }

  refuse(res, 404, "not_found");
}

async function writeConnectionFile(file: string, url: string, token: string): Promise<void> {
  const temp = `${file}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(temp, `${JSON.stringify({ url, token }, null, 2)}\n`, { mode: 0o600, flag: "wx" });
  await fs.rename(temp, file);
}

/** Starts the loopback-only assistant API with a fresh per-launch token. */
export async function startAssistantApi(options: AssistantApiOptions): Promise<AssistantApi> {
  const token = randomBytes(32).toString("base64url");
  const expectedAuth = digest(`Bearer ${token}`);
  let port = 0;

  const server = createServer((req, res) => {
    handle(req, res, options.host, expectedAuth, port).catch(() => {
      if (!res.headersSent) {
        refuse(res, 500, "internal_error");
      } else {
        res.destroy();
      }
    });
  });
  server.requestTimeout = 10_000;
  server.headersTimeout = 5_000;

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 0, AssistantApiHost, () => {
      server.off("error", reject);
      resolve();
    });
  });
  const bound = server.address() as AddressInfo;
  port = bound.port;

  const connectionFile = path.join(options.connectionDir, AssistantApiConnectionFile);
  const stop = () =>
    new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });

  try {
    await writeConnectionFile(connectionFile, `http://${AssistantApiHost}:${port}`, token);
  } catch (error) {
    await stop();
    throw error;
  }

  let closing: Promise<void> | null = null;
  return {
    address: bound.address,
    port,
    connectionFile,
    close() {
      closing ??= stop().then(() => fs.rm(connectionFile, { force: true }));
      return closing;
    },
  };
}
