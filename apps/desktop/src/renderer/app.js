/** @typedef {import("../main/desktop-snapshot.js").DesktopSnapshot} DesktopSnapshot */

const api = window.dailyApi;

if (!api) {
  document.body.innerHTML =
    "<p style='padding:24px'>dailyApi 不可用：预加载桥未暴露。</p>";
  throw new Error("dailyApi missing");
}

/** @type {DesktopSnapshot | null} */
let snapshot = null;
let expandedStepId = null;
let draggingStepId = null;
let settingsFieldsFilled = false;
let sequentialDetailOpen = false;

/** @param {number} width */
function layoutBand(width) {
  if (!Number.isFinite(width) || width > 720) {
    return "desktop";
  }
  if (width > 390) {
    return "compact";
  }
  return "sequential";
}

function currentLayoutWidth() {
  const injected = Number(document.documentElement.dataset.effectiveWidth);
  if (Number.isFinite(injected) && injected > 0) {
    return injected;
  }
  return window.innerWidth;
}

function applyLayoutBand() {
  const band = layoutBand(currentLayoutWidth());
  document.documentElement.dataset.layout = band;
  applySequentialPane();
}

function applySequentialPane() {
  const sequential = document.documentElement.dataset.layout === "sequential";
  const hasDetail = !!(
    snapshot?.planning.routeDetail || snapshot?.planning.selectedCaptureId
  );
  const showDetail = sequential && sequentialDetailOpen && hasDetail;
  els.planningView.classList.toggle("seq-list", sequential && !showDetail);
  els.planningView.classList.toggle("seq-detail", sequential && showDetail);
}

const lifecycleLabel = {
  Active: "进行中",
  Paused: "已暂停",
  Draft: "草稿",
  Completed: "已完成",
  Archived: "已归档",
};

const sectionLabel = {
  Current: "进行中",
  Paused: "已暂停",
  Draft: "草稿",
  Completed: "已完成",
};

const offDeviceFieldLabel = {
  schemaVersion: "请求格式版本",
  window: "当前介入时机",
  "telemetry.minutesSinceLastCompletion": "距离上次完成过了多少分钟",
  "telemetry.pauseOrDeferCountOnCurrentStep": "当前步骤被暂停或延后的次数",
  "telemetry.editsSinceLastCompletionOnCurrentStep": "上次完成后，当前步骤被改过几次",
  "telemetry.recentCompletionCount": "最近完成了几步",
  "taskContext.routeTitle": "路线标题",
  "taskContext.stepIndex": "当前是第几步",
  "taskContext.stepCount": "路线一共几步",
  "taskContext.actionText": "当前动作原文",
  "taskContext.completionStandard": "完成标准",
  "taskContext.doNotDo": "不要做的边界",
  "taskContext.fallbackAction": "预设的备选动作",
  "taskContext.justCompletedActionText": "刚刚完成的动作原文",
};

const els = {
  status: document.getElementById("status"),
  guideView: document.getElementById("guide-view"),
  planningView: document.getElementById("planning-view"),
  modeGuide: document.getElementById("mode-guide"),
  modePlanning: document.getElementById("mode-planning"),
  openCapture: document.getElementById("open-capture"),
  captureOverlay: document.getElementById("capture-overlay"),
  captureText: document.getElementById("capture-text"),
  captureCancel: document.getElementById("capture-cancel"),
  captureSubmit: document.getElementById("capture-submit"),
  aiSettingsOverlay: document.getElementById("ai-settings-overlay"),
  aiSettingsSheet: document.querySelector("#ai-settings-overlay .settings-sheet"),
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function labelLifecycle(value) {
  return lifecycleLabel[value] ?? value;
}

function labelSection(value) {
  return sectionLabel[value] ?? value;
}

/**
 * @param {DesktopSnapshot} snap
 */
function render(snap) {
  snapshot = snap;
  els.status.textContent = snap.statusMessage ?? "";
  els.status.classList.toggle("error", !!snap.statusIsError);

  els.modeGuide.classList.toggle("selected", snap.mode === "guide");
  els.modePlanning.classList.toggle("selected", snap.mode === "planning");
  els.modeGuide.setAttribute("aria-selected", snap.mode === "guide" ? "true" : "false");
  els.modePlanning.setAttribute("aria-selected", snap.mode === "planning" ? "true" : "false");

  els.guideView.classList.toggle("hidden", snap.mode !== "guide");
  els.planningView.classList.toggle("hidden", snap.mode !== "planning");
  els.captureOverlay.classList.toggle("hidden", !snap.captureOpen);
  els.aiSettingsOverlay.classList.toggle("hidden", !snap.aiSettingsOpen);

  applyLayoutBand();

  if (snap.mode === "guide") {
    renderGuide(snap);
  } else {
    const draft = captureEditDraft();
    renderPlanning(snap);
    if (draft && snap.planning.editing && snap.planning.routeDetail?.id === draft.routeId) {
      restoreEditDraft(draft);
    }
    applySequentialPane();
  }
  renderAiSettings(snap);
}

const draftFields = ["action", "completionStandard", "doNotDo", "fallbackAction"];

function captureEditDraft() {
  const title = document.getElementById("edit-title");
  if (!title) {
    return null;
  }
  const steps = {};
  for (const card of els.planningView.querySelectorAll(".step-card[data-step-id]")) {
    steps[card.dataset.stepId] = Object.fromEntries(
      draftFields.map((field) => [field, card.querySelector(`[data-field="${field}"]`).value]),
    );
  }
  const routeId = els.planningView.querySelector('[data-action="save-route"]').dataset.id;
  return { routeId, title: title.value, steps };
}

function restoreEditDraft(draft) {
  document.getElementById("edit-title").value = draft.title;
  for (const card of els.planningView.querySelectorAll(".step-card[data-step-id]")) {
    const fields = draft.steps[card.dataset.stepId];
    if (!fields) {
      continue;
    }
    for (const field of draftFields) {
      const input = card.querySelector(`[data-field="${field}"]`);
      // A step completed in guide mode since the draft was typed is locked; 保存 must not rewrite it.
      if (!input.readOnly) {
        input.value = fields[field];
      }
    }
  }
}

/**
 * @param {DesktopSnapshot} snap
 */
function renderGuide(snap) {
  const g = snap.guide;
  if (g.screen === "NoActiveRoute") {
    els.guideView.innerHTML = `
      <div class="guide-focus" data-testid="guide-no-active">
        <p class="guide-kicker">引导</p>
        <h1>没有活动路线</h1>
        <p class="guide-action">先准备一条路线，再回来继续。</p>
        <div class="guide-actions">
          <button type="button" class="btn btn-primary" data-action="to-planning">进入规划</button>
        </div>
      </div>`;
    return;
  }

  const heading =
    g.screen === "Fallback"
      ? "预设备选动作"
      : g.screen === "Blocked"
        ? "已暂停在此处"
        : "当前动作";

  const fields = [];
  if (g.completionStandard) {
    fields.push(
      `<div class="guide-field"><label>完成标准</label><div>${escapeHtml(g.completionStandard)}</div></div>`,
    );
  }
  if (g.doNotDo) {
    fields.push(
      `<div class="guide-field guide-boundary"><label>不要做</label><div>${escapeHtml(g.doNotDo)}</div></div>`,
    );
  }

  const actions = [];
  if (g.canCompleteCurrentStep) {
    actions.push(
      `<button type="button" class="btn btn-primary" data-action="complete">完成</button>`,
    );
  }
  if (g.canStartFallback) {
    actions.push(`<button type="button" class="btn btn-secondary" data-action="fallback">卡住了</button>`);
  }
  if (g.canCompleteFallback) {
    actions.push(
      `<button type="button" class="btn btn-primary" data-action="complete-fallback">完成备选</button>`,
    );
  }
  if (g.canReturnFromBlocked) {
    actions.push(
      `<button type="button" class="btn btn-primary" data-action="return-blocked">回到这里</button>`,
    );
  }
  if (g.canPause) {
    actions.push(`<button type="button" class="btn btn-secondary" data-action="pause">暂停</button>`);
  }

  // Guide must never render ghost / pending-suggestion UI (§6.3).
  els.guideView.innerHTML = `
    <div class="guide-focus" data-testid="guide-current">
      <p class="guide-kicker">${escapeHtml(g.routeTitle ?? "")} · ${escapeHtml(g.stepProgress ?? "")}</p>
      <h1>${escapeHtml(heading)}</h1>
      <div class="guide-action" data-testid="guide-action">${escapeHtml(g.action ?? "（无动作文案）")}</div>
      ${fields.join("")}
      <div class="guide-actions">${actions.join("")}</div>
    </div>`;
}

/**
 * @param {DesktopSnapshot} snap
 */
function renderPlanning(snap) {
  const p = snap.planning;
  const listHtml = p.destination === "Inbox" ? renderInboxList(p) : renderRouteList(p);
  const detailHtml =
    p.destination === "Inbox" ? renderInboxDetail(p) : renderRouteDetail(p, snap);
  const aiOn = !!snap.aiInterventionEnabled;
  const sequentialBack =
    document.documentElement.dataset.layout === "sequential" &&
    sequentialDetailOpen &&
    !!(p.routeDetail || p.selectedCaptureId)
      ? `<button type="button" class="btn btn-text" data-action="layout-back" data-testid="layout-back">返回列表</button>`
      : "";

  els.planningView.innerHTML = `
    <div class="planning-toolbar">
      ${sequentialBack}
      <button type="button" class="nav-item ${p.destination === "Routes" ? "selected" : ""}" data-action="dest-routes">路线</button>
      <button type="button" class="nav-item ${p.destination === "Inbox" ? "selected" : ""}" data-action="dest-inbox">收件箱</button>
      <button type="button" class="btn btn-text" data-action="create-route">新建路线</button>
      <span class="spacer"></span>
      <button type="button" class="nav-item ${aiOn ? "selected" : ""}" data-action="toggle-ai" data-testid="ai-toggle" title="AI 建议默认关闭；关闭时不显示建议">
        AI 建议：${aiOn ? "开" : "关"}
      </button>
      <button type="button" class="btn btn-text" data-action="open-ai-settings" data-testid="ai-settings-toggle">建议设置</button>
    </div>
    <div class="planning-layout">
      <aside class="rail" data-testid="planning-list">${listHtml}</aside>
      <section class="stage" data-testid="planning-detail">${detailHtml}</section>
    </div>`;
}

/**
 * @param {DesktopSnapshot} snap
 */
function renderAiSettings(snap) {
  if (!snap.aiSettingsOpen) {
    settingsFieldsFilled = false;
    return;
  }
  const keyState = snap.apiKeyConfigured ? "已保存密钥（不回显）" : "尚未保存密钥";
  const storage = snap.aiKeyStorageAvailable
    ? "本机安全存储可用"
    : "本机安全存储不可用，无法保存密钥";
  const fields = (snap.aiOffDeviceFields ?? [])
    .map((field) => `<li>${escapeHtml(offDeviceFieldLabel[field] ?? field)}</li>`)
    .join("");

  if (!settingsFieldsFilled) {
    els.aiSettingsSheet.innerHTML = `
      <h2>AI 建议设置</h2>
      <p class="hint">可选，默认关闭。关闭或连不上时，引导和规划照常可用。密钥只进本机安全存储。</p>
      <p class="meta" data-testid="ai-key-status">${escapeHtml(keyState)} · ${escapeHtml(storage)}</p>
      <div class="field-grid">
        <label>访问密钥（保存后不回显）
          <input id="ai-key-input" data-testid="ai-key-input" type="password" autocomplete="off" value="" placeholder="输入新密钥以设置或替换" />
        </label>
        <label>服务地址
          <input id="ai-endpoint-input" data-testid="ai-endpoint-input" value="${escapeHtml(snap.aiEndpoint ?? "")}" />
        </label>
        <label>模型名称
          <input id="ai-model-input" data-testid="ai-model-input" value="${escapeHtml(snap.aiModel ?? "")}" />
        </label>
      </div>
      <div class="guide-actions">
        <button type="button" class="btn btn-primary" data-action="save-api-key">保存密钥</button>
        <button type="button" class="btn btn-secondary" data-action="save-ai-config">保存地址与模型</button>
        <button type="button" class="btn btn-text" data-action="clear-api-key">清除密钥</button>
        <button type="button" class="btn btn-text" data-action="close-ai-settings">关闭</button>
      </div>
      <details class="disclosure">
        <summary>开启后，一次请求可能带上这些内容</summary>
        <ul class="ai-fields">${fields}</ul>
      </details>`;
    settingsFieldsFilled = true;
    return;
  }

  const status = els.aiSettingsSheet.querySelector("[data-testid='ai-key-status']");
  if (status) {
    status.textContent = `${keyState} · ${storage}`;
  }
}

function renderRouteList(p) {
  if (!p.routeSections.length) {
    return `<p class="meta">还没有路线。可新建一条草稿。</p>`;
  }
  return p.routeSections
    .map((section) => {
      const items = section.items
        .map((item) => {
          const selected = item.id === p.selectedRouteId ? "selected" : "";
          return `
            <button type="button" class="list-row ${selected}" data-action="select-route" data-id="${escapeHtml(item.id)}">
              <div class="title">${escapeHtml(item.title)}</div>
              <div class="sub">${escapeHtml(labelLifecycle(item.lifecycle))} · ${escapeHtml(item.progressText)} · ${escapeHtml(item.nextAction)}</div>
            </button>`;
        })
        .join("");
      return `<div class="route-section"><div class="section-label">${escapeHtml(labelSection(section.title))}</div>${items}</div>`;
    })
    .join("");
}

function renderInboxList(p) {
  const filters = ["All", "Unorganized", "Organized"]
    .map((filter) => {
      const label =
        filter === "All" ? "全部" : filter === "Unorganized" ? "未整理" : "已整理";
      return `<button type="button" class="nav-item ${p.inboxFilter === filter ? "selected" : ""}" data-action="inbox-filter" data-filter="${filter}">${label}</button>`;
    })
    .join("");

  const items = p.inbox.length
    ? p.inbox
        .map((capture) => {
          const selected = capture.id === p.selectedCaptureId ? "selected" : "";
          return `
            <button type="button" class="list-row ${selected}" data-action="select-capture" data-id="${escapeHtml(capture.id)}">
              <div class="title">${escapeHtml(capture.displayText)}</div>
              <div class="sub">${escapeHtml(capture.capturedAt)}</div>
            </button>`;
        })
        .join("")
    : `<p class="meta">收件箱为空。</p>`;

  return `<div class="planning-toolbar">${filters}</div>${items}`;
}

function renderInboxDetail(p) {
  const capture = p.inbox.find((item) => item.id === p.selectedCaptureId);
  if (!capture) {
    return `<h2>收件箱</h2><p class="meta">选择一条想法查看。</p>`;
  }
  return `
    <h2>收件箱详情</h2>
    <div class="guide-field"><label>捕捉时间</label><div>${escapeHtml(capture.capturedAt)}</div></div>
    <div class="guide-field"><label>原文</label><div>${escapeHtml(capture.rawText)}</div></div>
    <div class="guide-field"><label>整理后</label><div>${escapeHtml(capture.organizedText ?? "（尚未整理）")}</div></div>`;
}

/**
 * @param {DesktopSnapshot["planning"]} p
 * @param {DesktopSnapshot} snap
 */
function renderRouteDetail(p, snap) {
  const detail = p.routeDetail;
  if (!detail) {
    return `<h2>路线详情</h2><p class="meta">选择一条路线查看步骤。</p>`;
  }

  if (p.editing) {
    const stepEditors = detail.steps
      .map((step, index) => renderStepCard(step, index, detail, true))
      .join("");

    return `
      <h2 data-testid="route-detail-title">编辑：${escapeHtml(detail.title)}</h2>
      <div class="field-grid">
        <label>标题<input id="edit-title" value="${escapeHtml(detail.title)}" /></label>
      </div>
      <div class="step-list" data-reorder-list>${stepEditors}</div>
      <div class="guide-actions">
        <button type="button" class="btn btn-primary" data-action="save-route" data-id="${escapeHtml(detail.id)}">保存</button>
        <button type="button" class="btn btn-text" data-action="cancel-edit">取消</button>
      </div>
      ${renderGhostRegion(detail, snap)}`;
  }

  const steps = detail.steps
    .map((step, index) => renderStepCard(step, index, detail, false))
    .join("");

  return `
    <h2 data-testid="route-detail-title">${escapeHtml(detail.title)}</h2>
    <p class="meta">${escapeHtml(labelLifecycle(detail.lifecycle))} · ${detail.steps.length} 步</p>
    <div class="step-list">${steps}</div>
    <div class="guide-actions">
      ${detail.canActivate ? `<button type="button" class="btn btn-primary" data-action="activate">激活并引导</button>` : ""}
      <button type="button" class="btn btn-secondary" data-action="begin-edit">编辑</button>
    </div>
    ${renderGhostRegion(detail, snap)}`;
}

function renderStepCard(step, index, detail, editing) {
  const current = detail.currentStepId === step.id;
  const expanded =
    expandedStepId === ""
      ? false
      : expandedStepId === step.id || (expandedStepId == null && current);
  const classes = [
    "step-card",
    step.isCompleted ? "done" : "",
    current ? "current" : "",
    expanded ? "expanded" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const detailBody = editing
    ? `
        <div class="field-grid">
          <label>动作<input data-field="action" value="${escapeHtml(step.action)}" ${step.isCompleted ? "readonly" : ""} /></label>
          <label>完成标准<input data-field="completionStandard" value="${escapeHtml(step.completionStandard)}" ${step.isCompleted ? "readonly" : ""} /></label>
          <label>不要做<input data-field="doNotDo" value="${escapeHtml(step.doNotDo)}" ${step.isCompleted ? "readonly" : ""} /></label>
          <label>备选<input data-field="fallbackAction" value="${escapeHtml(step.fallbackAction ?? "")}" ${step.isCompleted ? "readonly" : ""} /></label>
          <input type="hidden" data-field="isCompleted" value="${step.isCompleted ? "1" : "0"}" />
        </div>
        <div class="step-tools">
          <button type="button" class="btn btn-text" data-action="move-up" data-id="${escapeHtml(step.id)}" ${index === 0 ? "disabled" : ""}>上移</button>
          <button type="button" class="btn btn-text" data-action="move-down" data-id="${escapeHtml(step.id)}" ${index === detail.steps.length - 1 ? "disabled" : ""}>下移</button>
          <button type="button" class="btn btn-secondary" data-action="split-step" data-id="${escapeHtml(step.id)}" ${step.isCompleted ? "disabled" : ""}>拆分</button>
        </div>`
    : `
        <p class="meta">完成：${escapeHtml(step.completionStandard)}</p>
        <p class="meta">不要：${escapeHtml(step.doNotDo)}</p>`;

  return `
    <article class="${classes}" data-step-id="${escapeHtml(step.id)}" ${editing ? 'draggable="true"' : ""}>
      <button type="button" class="step-head" data-action="toggle-step" data-id="${escapeHtml(step.id)}">
        ${editing ? `<span class="drag-handle" aria-hidden="true">⋮⋮</span>` : ""}
        <span class="step-index">${index + 1}</span>
        <span class="step-title">${escapeHtml(step.action)}${current ? " · 当前" : ""}${step.isCompleted ? " · 完成" : ""}</span>
      </button>
      <div class="step-detail"><div class="step-detail-inner">${detailBody}</div></div>
    </article>`;
}

/**
 * @param {NonNullable<DesktopSnapshot["planning"]["routeDetail"]>} detail
 * @param {DesktopSnapshot} snap
 */
function renderGhostRegion(detail, snap) {
  if (!snap.aiInterventionEnabled || !detail.ghost?.isVisible) {
    return "";
  }

  const items = detail.ghost.items
    .map((item) => {
      const adopt = item.canAdopt
        ? `<button type="button" class="btn btn-secondary" data-action="adopt-suggestion" data-id="${escapeHtml(item.suggestionId)}">采纳</button>`
        : "";
      return `
        <div class="ghost-item" data-testid="ghost-item" data-kind="${escapeHtml(item.kind)}">
          <div class="ghost-summary">${escapeHtml(item.summary)}</div>
          <div class="ghost-actions">
            ${adopt}
            <button type="button" class="btn btn-text" data-action="strike-suggestion" data-id="${escapeHtml(item.suggestionId)}">划掉</button>
          </div>
        </div>`;
    })
    .join("");

  return `
    <div id="PendingSuggestionGhostRegion" data-testid="ghost-region" class="ghost-region">
      <h3>待采纳建议</h3>
      <p class="ghost-hint">建议不是已保存步骤；忽略即保持待采纳。</p>
      ${items}
    </div>`;
}

async function invoke(command) {
  const next = await api.invoke(command);
  render(next);
  return next;
}

els.modeGuide.addEventListener("click", () => invoke({ type: "setMode", mode: "guide" }));
els.modePlanning.addEventListener("click", () =>
  invoke({ type: "setMode", mode: "planning" }),
);
els.openCapture.addEventListener("click", () => invoke({ type: "openCapture" }));
els.captureCancel.addEventListener("click", () => invoke({ type: "cancelCapture" }));
els.captureSubmit.addEventListener("click", () =>
  invoke({ type: "submitCapture", rawText: els.captureText.value }),
);

document.body.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  const actionEl = target.closest("[data-action]");
  if (!(actionEl instanceof HTMLElement)) {
    return;
  }
  const action = actionEl.dataset.action;
  const id = actionEl.dataset.id;
  switch (action) {
    case "to-planning":
      await invoke({ type: "setMode", mode: "planning" });
      break;
    case "open-capture":
      await invoke({ type: "openCapture" });
      break;
    case "cancel-capture":
      await invoke({ type: "cancelCapture" });
      break;
    case "complete":
      await invoke({ type: "completeCurrentStep" });
      break;
    case "pause":
      await invoke({ type: "pause", note: null });
      break;
    case "fallback":
      await invoke({ type: "startFallback" });
      break;
    case "complete-fallback":
      await invoke({ type: "completeFallback" });
      break;
    case "return-blocked":
      await invoke({ type: "returnFromBlocked" });
      break;
    case "dest-routes":
      await invoke({ type: "setPlanningDestination", destination: "Routes" });
      break;
    case "dest-inbox":
      await invoke({ type: "setPlanningDestination", destination: "Inbox" });
      break;
    case "inbox-filter":
      await invoke({
        type: "setInboxFilter",
        filter: /** @type {"All"|"Unorganized"|"Organized"} */ (actionEl.dataset.filter),
      });
      break;
    case "select-route":
      expandedStepId = null;
      sequentialDetailOpen = true;
      await invoke({ type: "selectRoute", routeId: id });
      break;
    case "select-capture":
      sequentialDetailOpen = true;
      await invoke({ type: "selectCapture", captureId: id });
      break;
    case "layout-back":
      sequentialDetailOpen = false;
      if (snapshot) {
        render(snapshot);
      }
      break;
    case "activate":
      await invoke({ type: "activateSelectedRoute" });
      break;
    case "begin-edit":
      sequentialDetailOpen = true;
      expandedStepId = snapshot?.planning.routeDetail?.currentStepId ?? snapshot?.planning.routeDetail?.steps[0]?.id ?? null;
      await invoke({ type: "beginEditRoute" });
      break;
    case "cancel-edit":
      expandedStepId = null;
      await invoke({ type: "cancelEditRoute" });
      break;
    case "toggle-step": {
      const detail = snapshot?.planning.routeDetail;
      const current = detail?.currentStepId === id;
      const open =
        expandedStepId === id || (expandedStepId == null && current);
      expandedStepId = open ? "" : id;
      if (snapshot) {
        render(snapshot);
      }
      break;
    }
    case "split-step":
      await invoke({
        type: "splitStep",
        routeId: snapshot.planning.routeDetail.id,
        stepId: id,
      });
      break;
    case "move-up":
      await invoke({
        type: "moveStep",
        routeId: snapshot.planning.routeDetail.id,
        stepId: id,
        direction: "up",
      });
      break;
    case "move-down":
      await invoke({
        type: "moveStep",
        routeId: snapshot.planning.routeDetail.id,
        stepId: id,
        direction: "down",
      });
      break;
    case "save-route": {
      const title = /** @type {HTMLInputElement} */ (
        document.getElementById("edit-title")
      ).value;
      const stepRows = [...document.querySelectorAll(".step-card[data-step-id]")];
      const steps = stepRows.map((row) => {
        const read = (field) =>
          /** @type {HTMLInputElement} */ (row.querySelector(`[data-field="${field}"]`))
            .value;
        return {
          id: row.getAttribute("data-step-id"),
          action: read("action"),
          completionStandard: read("completionStandard"),
          doNotDo: read("doNotDo"),
          fallbackAction: read("fallbackAction") || null,
          isCompleted: read("isCompleted") === "1",
        };
      });
      await invoke({ type: "saveRoute", routeId: id, title, steps });
      break;
    }
    case "create-route":
      sequentialDetailOpen = true;
      await invoke({
        type: "createRoute",
        title: "新草稿路线",
        steps: [
          {
            action: "写下第一个动作",
            completionStandard: "动作已开始",
            doNotDo: "不要同时开多条线",
          },
        ],
      });
      break;
    case "toggle-ai":
      await invoke({
        type: "setAiInterventionEnabled",
        enabled: !snapshot?.aiInterventionEnabled,
      });
      break;
    case "open-ai-settings":
      await invoke({ type: "openAiSettings" });
      break;
    case "close-ai-settings":
      await invoke({ type: "closeAiSettings" });
      break;
    case "save-api-key": {
      const input = /** @type {HTMLInputElement | null} */ (
        document.getElementById("ai-key-input")
      );
      const apiKey = input?.value ?? "";
      if (input) {
        input.value = "";
      }
      await invoke({ type: "saveApiKey", apiKey });
      break;
    }
    case "clear-api-key":
      await invoke({ type: "clearApiKey" });
      break;
    case "save-ai-config": {
      const endpoint = /** @type {HTMLInputElement} */ (
        document.getElementById("ai-endpoint-input")
      ).value;
      const model = /** @type {HTMLInputElement} */ (
        document.getElementById("ai-model-input")
      ).value;
      await invoke({ type: "saveAiProviderConfig", endpoint, model });
      break;
    }
    case "adopt-suggestion":
      await invoke({ type: "adoptPendingSuggestion", suggestionId: id });
      break;
    case "strike-suggestion":
      await invoke({ type: "strikePendingSuggestion", suggestionId: id });
      break;
    default:
      break;
  }
});

/** Matches `.step-card.drop-slot { margin-top: 28px }` — the opened gap above the card. */
const DROP_SLOT_GAP_PX = 28;

function clearDragSlotClasses() {
  document.querySelectorAll(".step-card.drop-slot, .step-card.dragging").forEach((node) => {
    node.classList.remove("drop-slot", "dragging");
  });
}

function dropSlotGapContains(card, clientX, clientY) {
  const rect = card.getBoundingClientRect();
  return (
    clientX >= rect.left &&
    clientX <= rect.right &&
    clientY >= rect.top - DROP_SLOT_GAP_PX &&
    clientY < rect.top
  );
}

function stepCardFromPoint(event) {
  // Prefer the indicated gap over whatever elementFromPoint hit (prior card, footer, …).
  const slotted = document.querySelector(".step-card.drop-slot");
  if (slotted instanceof HTMLElement && dropSlotGapContains(slotted, event.clientX, event.clientY)) {
    return slotted;
  }
  const el = event.target instanceof HTMLElement ? event.target : null;
  const direct = el?.closest(".step-card[data-step-id]");
  return direct instanceof HTMLElement ? direct : null;
}

document.body.addEventListener("dragstart", (event) => {
  const card = event.target instanceof HTMLElement ? event.target.closest(".step-card[draggable='true']") : null;
  if (!(card instanceof HTMLElement) || !event.dataTransfer) {
    return;
  }
  draggingStepId = card.getAttribute("data-step-id");
  card.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggingStepId ?? "");
});

document.body.addEventListener("dragover", (event) => {
  if (!draggingStepId) {
    return;
  }
  const card = stepCardFromPoint(event);
  if (card instanceof HTMLElement) {
    event.preventDefault();
    document.querySelectorAll(".step-card.drop-slot").forEach((node) => node.classList.remove("drop-slot"));
    if (card.getAttribute("data-step-id") !== draggingStepId) {
      card.classList.add("drop-slot");
    }
    return;
  }
  document.querySelectorAll(".step-card.drop-slot").forEach((node) => node.classList.remove("drop-slot"));
});

document.body.addEventListener("drop", async (event) => {
  const card = stepCardFromPoint(event);
  clearDragSlotClasses();
  if (!(card instanceof HTMLElement) || !draggingStepId || !snapshot?.planning.routeDetail) {
    draggingStepId = null;
    return;
  }
  event.preventDefault();
  const targetId = card.getAttribute("data-step-id");
  const steps = snapshot.planning.routeDetail.steps;
  const toIndex = steps.findIndex((step) => step.id === targetId);
  const fromId = draggingStepId;
  draggingStepId = null;
  if (toIndex < 0 || fromId === targetId) {
    return;
  }
  await invoke({
    type: "reorderStep",
    routeId: snapshot.planning.routeDetail.id,
    stepId: fromId,
    toIndex,
  });
});

document.body.addEventListener("dragend", () => {
  clearDragSlotClasses();
  draggingStepId = null;
});

window.addEventListener("resize", () => {
  if (snapshot) {
    render(snapshot);
  } else {
    applyLayoutBand();
  }
});

api.onSnapshot((snap) => render(snap));

api.getSnapshot().then((snap) => render(snap));
applyLayoutBand();
