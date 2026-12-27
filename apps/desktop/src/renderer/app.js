/** @typedef {import("../main/desktop-snapshot.js").DesktopSnapshot} DesktopSnapshot */

const api = window.dailyApi;

if (!api) {
  document.body.innerHTML =
    "<p style='padding:24px'>dailyApi 不可用：预加载桥未暴露。</p>";
  throw new Error("dailyApi missing");
}

/** @type {DesktopSnapshot | null} */
let snapshot = null;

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
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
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

  els.guideView.classList.toggle("hidden", snap.mode !== "guide");
  els.planningView.classList.toggle("hidden", snap.mode !== "planning");
  els.captureOverlay.classList.toggle("hidden", !snap.captureOpen);

  if (snap.mode === "guide") {
    renderGuide(snap);
  } else {
    renderPlanning(snap);
  }
}

/**
 * @param {DesktopSnapshot} snap
 */
function renderGuide(snap) {
  const g = snap.guide;
  if (g.screen === "NoActiveRoute") {
    els.guideView.innerHTML = `
      <div class="guide-card" data-testid="guide-no-active">
        <h1>没有活动路线</h1>
        <p class="guide-meta">进入规划准备一条路线，或先捕捉一个想法。</p>
        <div class="guide-actions">
          <button type="button" class="primary" data-action="to-planning">进入规划</button>
          <button type="button" data-action="open-capture">捕捉</button>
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
      `<div class="guide-field"><label>不要做</label><div>${escapeHtml(g.doNotDo)}</div></div>`,
    );
  }

  const actions = [];
  if (g.canCompleteCurrentStep) {
    actions.push(
      `<button type="button" class="primary" data-action="complete">完成</button>`,
    );
  }
  if (g.canStartFallback) {
    actions.push(`<button type="button" data-action="fallback">卡住了</button>`);
  }
  if (g.canCompleteFallback) {
    actions.push(
      `<button type="button" class="primary" data-action="complete-fallback">完成备选</button>`,
    );
  }
  if (g.canReturnFromBlocked) {
    actions.push(
      `<button type="button" class="primary" data-action="return-blocked">回到这里</button>`,
    );
  }
  if (g.canPause) {
    actions.push(`<button type="button" data-action="pause">暂停</button>`);
  }
  if (g.canCapture) {
    actions.push(`<button type="button" data-action="open-capture">捕捉</button>`);
  }

  // Guide must never render ghost / pending-suggestion UI (§6.3).
  els.guideView.innerHTML = `
    <div class="guide-card" data-testid="guide-current">
      <h1>${escapeHtml(heading)}</h1>
      <div class="guide-meta">${escapeHtml(g.routeTitle ?? "")} · ${escapeHtml(g.stepProgress ?? "")}</div>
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
  const listHtml =
    p.destination === "Inbox"
      ? renderInboxList(p)
      : renderRouteList(p);

  const detailHtml =
    p.destination === "Inbox"
      ? renderInboxDetail(p)
      : renderRouteDetail(p, snap);

  const aiOn = !!snap.aiInterventionEnabled;
  els.planningView.innerHTML = `
    <div class="dest-tabs">
      <button type="button" data-action="dest-routes" class="${p.destination === "Routes" ? "selected" : ""}">路线</button>
      <button type="button" data-action="dest-inbox" class="${p.destination === "Inbox" ? "selected" : ""}">收件箱</button>
      <button type="button" data-action="create-route">新建路线</button>
      <button type="button" data-action="toggle-ai" data-testid="ai-toggle" class="${aiOn ? "selected" : ""}" title="AI 场务默认关闭；关闭时不显示建议入口">
        AI 场务：${aiOn ? "开" : "关"}
      </button>
      <button type="button" data-action="open-ai-settings" data-testid="ai-settings-toggle">AI 设置</button>
    </div>
    ${snap.aiSettingsOpen ? renderAiSettings(snap) : ""}
    <div class="planning-layout">
      <aside class="panel" data-testid="planning-list">${listHtml}</aside>
      <section class="panel" data-testid="planning-detail">${detailHtml}</section>
    </div>`;
}

/**
 * Key settings never echo a stored secret. The password field stays empty.
 * @param {DesktopSnapshot} snap
 */
function renderAiSettings(snap) {
  const keyState = snap.apiKeyConfigured ? "已保存密钥（不回显）" : "尚未保存密钥";
  const storage = snap.aiKeyStorageAvailable
    ? "安全存储可用"
    : "本机安全存储不可用，无法保存密钥";
  const fields = (snap.aiOffDeviceFields ?? [])
    .map((field) => `<li>${escapeHtml(field)}</li>`)
    .join("");
  return `
    <section class="panel ai-settings" data-testid="ai-settings">
      <h2>AI 设置</h2>
      <p class="guide-meta">可选、默认关闭。密钥只进操作系统安全存储，不写入配置、数据库或日志。</p>
      <p data-testid="ai-key-status">${escapeHtml(keyState)} · ${escapeHtml(storage)}</p>
      <div class="field-grid">
        <label>API key（保存后不回显）
          <input id="ai-key-input" data-testid="ai-key-input" type="password" autocomplete="off" value="" placeholder="输入新密钥以设置或替换" />
        </label>
        <label>端点
          <input id="ai-endpoint-input" data-testid="ai-endpoint-input" value="${escapeHtml(snap.aiEndpoint ?? "")}" />
        </label>
        <label>模型
          <input id="ai-model-input" data-testid="ai-model-input" value="${escapeHtml(snap.aiModel ?? "")}" />
        </label>
      </div>
      <div class="guide-actions">
        <button type="button" class="primary" data-action="save-api-key">保存密钥</button>
        <button type="button" data-action="clear-api-key">清除密钥</button>
        <button type="button" data-action="save-ai-config">保存端点与模型</button>
        <button type="button" data-action="close-ai-settings">关闭</button>
      </div>
      <p class="ghost-hint">开启后一次请求可能离开本机的字段：</p>
      <ul class="ai-fields">${fields}</ul>
    </section>`;
}

function renderRouteList(p) {
  if (!p.routeSections.length) {
    return `<p>还没有路线。可新建一条草稿。</p>`;
  }
  return p.routeSections
    .map((section) => {
      const items = section.items
        .map((item) => {
          const selected = item.id === p.selectedRouteId ? "selected" : "";
          return `
            <button type="button" class="list-button ${selected}" data-action="select-route" data-id="${escapeHtml(item.id)}">
              <div class="title">${escapeHtml(item.title)}</div>
              <div class="sub">${escapeHtml(item.lifecycle)} · ${escapeHtml(item.progressText)} · ${escapeHtml(item.nextAction)}</div>
            </button>`;
        })
        .join("");
      return `<div class="route-section"><h3>${escapeHtml(section.title)}</h3>${items}</div>`;
    })
    .join("");
}

function renderInboxList(p) {
  const filters = ["All", "Unorganized", "Organized"]
    .map((filter) => {
      const label =
        filter === "All" ? "全部" : filter === "Unorganized" ? "未整理" : "已整理";
      return `<button type="button" data-action="inbox-filter" data-filter="${filter}" class="${p.inboxFilter === filter ? "selected" : ""}">${label}</button>`;
    })
    .join("");

  const items = p.inbox.length
    ? p.inbox
        .map((capture) => {
          const selected = capture.id === p.selectedCaptureId ? "selected" : "";
          return `
            <button type="button" class="list-button ${selected}" data-action="select-capture" data-id="${escapeHtml(capture.id)}">
              <div class="title">${escapeHtml(capture.displayText)}</div>
              <div class="sub">${escapeHtml(capture.capturedAt)}</div>
            </button>`;
        })
        .join("")
    : `<p>收件箱为空。</p>`;

  return `<div class="filter-tabs">${filters}</div>${items}`;
}

function renderInboxDetail(p) {
  const capture = p.inbox.find((item) => item.id === p.selectedCaptureId);
  if (!capture) {
    return `<h2>收件箱</h2><p>选择一条想法查看。</p>`;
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
    return `<h2>路线详情</h2><p>选择一条路线查看步骤。</p>`;
  }

  if (p.editing) {
    const stepEditors = detail.steps
      .map((step, index) => {
        return `
          <div class="step-row" data-step-id="${escapeHtml(step.id)}">
            <strong>步骤 ${index + 1}${step.isCompleted ? "（已完成）" : ""}</strong>
            <div class="field-grid">
              <label>动作<input data-field="action" value="${escapeHtml(step.action)}" ${step.isCompleted ? "readonly" : ""} /></label>
              <label>完成标准<input data-field="completionStandard" value="${escapeHtml(step.completionStandard)}" ${step.isCompleted ? "readonly" : ""} /></label>
              <label>不要做<input data-field="doNotDo" value="${escapeHtml(step.doNotDo)}" ${step.isCompleted ? "readonly" : ""} /></label>
              <label>备选<input data-field="fallbackAction" value="${escapeHtml(step.fallbackAction ?? "")}" ${step.isCompleted ? "readonly" : ""} /></label>
              <input type="hidden" data-field="isCompleted" value="${step.isCompleted ? "1" : "0"}" />
            </div>
            <div class="step-tools">
              <button type="button" data-action="move-up" data-id="${escapeHtml(step.id)}" ${index === 0 ? "disabled" : ""}>上移</button>
              <button type="button" data-action="move-down" data-id="${escapeHtml(step.id)}" ${index === detail.steps.length - 1 ? "disabled" : ""}>下移</button>
              <button type="button" data-action="split-step" data-id="${escapeHtml(step.id)}" ${step.isCompleted ? "disabled" : ""}>拆分</button>
            </div>
          </div>`;
      })
      .join("");

    return `
      <h2 data-testid="route-detail-title">编辑：${escapeHtml(detail.title)}</h2>
      <div class="field-grid">
        <label>标题<input id="edit-title" value="${escapeHtml(detail.title)}" /></label>
      </div>
      ${stepEditors}
      <div class="guide-actions">
        <button type="button" class="primary" data-action="save-route" data-id="${escapeHtml(detail.id)}">保存</button>
        <button type="button" data-action="cancel-edit">取消</button>
      </div>
      ${renderGhostRegion(detail, snap)}`;
  }

  const steps = detail.steps
    .map((step, index) => {
      const current = detail.currentStepId === step.id;
      const classes = ["step-row", step.isCompleted ? "done" : "", current ? "current" : ""]
        .filter(Boolean)
        .join(" ");
      return `
        <div class="${classes}">
          <strong>${index + 1}. ${escapeHtml(step.action)}${current ? " ← 当前" : ""}${step.isCompleted ? " ✓" : ""}</strong>
          <div class="sub">完成：${escapeHtml(step.completionStandard)}</div>
          <div class="sub">不要：${escapeHtml(step.doNotDo)}</div>
        </div>`;
    })
    .join("");

  return `
    <h2 data-testid="route-detail-title">${escapeHtml(detail.title)}</h2>
    <p class="guide-meta">${escapeHtml(detail.lifecycle)} · ${detail.steps.length} 步</p>
    ${steps}
    <div class="guide-actions">
      ${detail.canActivate ? `<button type="button" class="primary" data-action="activate">激活并引导</button>` : ""}
      <button type="button" data-action="begin-edit">编辑 / 拆分 / 重排</button>
    </div>
    ${renderGhostRegion(detail, snap)}`;
}

/**
 * Single ghost region on planning route detail (§6.10).
 * Hidden when AI is off even if pending suggestions exist (§6.1).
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
        ? `<button type="button" class="primary" data-action="adopt-suggestion" data-id="${escapeHtml(item.suggestionId)}">采纳</button>`
        : "";
      return `
        <div class="ghost-item" data-testid="ghost-item" data-kind="${escapeHtml(item.kind)}">
          <div class="ghost-summary">${escapeHtml(item.summary)}</div>
          <div class="ghost-actions">
            ${adopt}
            <button type="button" data-action="strike-suggestion" data-id="${escapeHtml(item.suggestionId)}">划掉</button>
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
      await invoke({ type: "selectRoute", routeId: id });
      break;
    case "select-capture":
      await invoke({ type: "selectCapture", captureId: id });
      break;
    case "activate":
      await invoke({ type: "activateSelectedRoute" });
      break;
    case "begin-edit":
      await invoke({ type: "beginEditRoute" });
      break;
    case "cancel-edit":
      await invoke({ type: "cancelEditRoute" });
      break;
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
      const stepRows = [...document.querySelectorAll(".step-row[data-step-id]")];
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

api.onSnapshot((snap) => render(snap));

api.getSnapshot().then((snap) => render(snap));
