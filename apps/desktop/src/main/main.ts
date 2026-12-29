import {
  app,
  BrowserWindow,
  screen,
  type Display,
} from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs/promises";
import { SqliteStateStore } from "@daily/core";
import { loadAiProviderConfig, saveAiProviderConfig } from "./ai-provider-config.js";
import { startAssistantApi, type AssistantApi } from "./assistant-api.js";
import { DesktopAppController } from "./desktop-app-controller.js";
import { createElectronSafeStorageSecretStore } from "./electron-secret-store.js";
import { registerDesktopIpc } from "./register-ipc.js";
import {
  dipToPhysicalPixels,
  MIN_PHYSICAL_HEIGHT,
  MIN_PHYSICAL_WIDTH,
  minWindowSizeDip,
} from "./window-size.js";
import { layoutBand } from "./layout-width.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rendererIndex = path.join(__dirname, "../renderer/index.html");

const argv = process.argv.slice(2);
const verifyMinSize = argv.includes("--verify-min-size");
const takeScreenshot = argv.includes("--screenshot");
const screenshotStep4 = argv.includes("--screenshot-step4");
const screenshotStep5 = argv.includes("--screenshot-step5");
const screenshotStep6 = argv.includes("--screenshot-step6");
const screenshotStep7 = argv.includes("--screenshot-step7");
const checkEditDrafts = argv.includes("--check-edit-drafts");
const checkDragGap = argv.includes("--check-drag-gap");
const screenshotStep8 = argv.includes("--screenshot-step8");
const checkNarrowLayout = argv.includes("--check-narrow-layout");
const checkAssistantApi = argv.includes("--check-assistant-api");
const assistantApiEnabled =
  argv.includes("--assistant-api") || process.env.DAILY_ASSISTANT_API === "1" || checkAssistantApi;
const demoSeed =
  argv.includes("--demo-seed") ||
  screenshotStep4 ||
  screenshotStep5 ||
  screenshotStep6 ||
  screenshotStep7 ||
  screenshotStep8 ||
  checkEditDrafts ||
  checkDragGap ||
  checkNarrowLayout ||
  checkAssistantApi;
const ghostDemoSeed =
  argv.includes("--ghost-demo") || screenshotStep5 || screenshotStep8 || checkNarrowLayout;
const initialModeArg = argv.find((item) => item.startsWith("--ui-mode="));
const initialMode =
  initialModeArg?.slice("--ui-mode=".length) === "planning" ? "planning" : "guide";

// Must be set before ready. Cloud Linux agents commonly need these.
if (process.platform === "linux") {
  app.commandLine.appendSwitch("no-sandbox");
  app.commandLine.appendSwitch("disable-gpu");
  app.commandLine.appendSwitch("disable-dev-shm-usage");
  app.commandLine.appendSwitch("password-store", "gnome-libsecret");
}

let mainWindow: BrowserWindow | null = null;
let controller: DesktopAppController | null = null;
let assistantApi: AssistantApi | null = null;

function resolveArtifactDir(): string {
  return (
    process.env.DAILY_DESKTOP_ARTIFACT_DIR?.trim() ||
    path.join(app.getPath("temp"), "daily-desktop-artifacts")
  );
}

function resolveDatabasePath(): string {
  const fromEnv = process.env.DAILY_DATABASE_PATH?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  return path.join(app.getPath("userData"), "daily-state.sqlite");
}

function resolveScaleFactor(display?: Display): number {
  return display?.scaleFactor ?? screen.getPrimaryDisplay().scaleFactor;
}

function applyMinimumSize(win: BrowserWindow, scaleFactor: number): void {
  const min = minWindowSizeDip(scaleFactor);
  win.setMinimumSize(min.width, min.height);
}

function createWindow(): BrowserWindow {
  const display = screen.getPrimaryDisplay();
  const scaleFactor = resolveScaleFactor(display);
  const min = minWindowSizeDip(scaleFactor);

  const win = new BrowserWindow({
    width: Math.max(960, min.width),
    // Taller default so planning ghost region stays in-frame for step-5 screenshots.
    height: Math.max(
      screenshotStep5 || screenshotStep6 || screenshotStep7 || screenshotStep8 || checkAssistantApi ? 960 : 680,
      min.height,
    ),
    minWidth: min.width,
    minHeight: min.height,
    show: false,
    title: "Daily",
    autoHideMenuBar: true,
    backgroundColor: "#f8faf5",
    webPreferences: {
      preload: path.join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      // Sandboxed renderer + broken/noexec /dev/shm on some cloud agents
      // fails page paint. Keep isolation; no Node in renderer; no store APIs.
      sandbox: false,
    },
  });

  void win.loadFile(rendererIndex);
  win.setMenuBarVisibility(false);

  win.once("ready-to-show", () => {
    win.show();
  });

  const refreshMinForDisplay = () => {
    const current = screen.getDisplayMatching(win.getBounds());
    applyMinimumSize(win, resolveScaleFactor(current));
  };

  screen.on("display-metrics-changed", refreshMinForDisplay);
  screen.on("display-added", refreshMinForDisplay);
  screen.on("display-removed", refreshMinForDisplay);

  return win;
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function runMinSizeVerification(win: BrowserWindow): Promise<number> {
  const artifactDir = resolveArtifactDir();
  await fs.mkdir(artifactDir, { recursive: true });

  const display = screen.getDisplayMatching(win.getBounds());
  const scaleFactor = resolveScaleFactor(display);
  const expectedMinDip = minWindowSizeDip(scaleFactor);
  const reportedMin = win.getMinimumSize();
  const sizeBefore = win.getSize();
  const contentBefore = win.getContentSize();

  const probeDipWidth = Math.max(1, expectedMinDip.width - 40);
  const probeDipHeight = Math.max(1, expectedMinDip.height - 40);
  win.setSize(probeDipWidth, probeDipHeight);
  await new Promise((resolve) => setTimeout(resolve, 250));

  const sizeAfterProbe = win.getSize();
  const contentAfterProbe = win.getContentSize();
  const physicalAfter = {
    width: dipToPhysicalPixels(sizeAfterProbe[0], scaleFactor),
    height: dipToPhysicalPixels(sizeAfterProbe[1], scaleFactor),
  };

  const minDipMatches =
    reportedMin[0] === expectedMinDip.width &&
    reportedMin[1] === expectedMinDip.height;
  const clampedToMinDip =
    sizeAfterProbe[0] >= expectedMinDip.width &&
    sizeAfterProbe[1] >= expectedMinDip.height;
  const physicalFloorHeld =
    physicalAfter.width >= MIN_PHYSICAL_WIDTH &&
    physicalAfter.height >= MIN_PHYSICAL_HEIGHT;

  const report = {
    verifiedAt: new Date().toISOString(),
    platform: process.platform,
    scaleFactor,
    expectedMinDip,
    reportedMinimumSizeDip: { width: reportedMin[0], height: reportedMin[1] },
    sizeBeforeDip: { width: sizeBefore[0], height: sizeBefore[1] },
    contentBeforeDip: { width: contentBefore[0], height: contentBefore[1] },
    probeAttemptDip: { width: probeDipWidth, height: probeDipHeight },
    sizeAfterProbeDip: {
      width: sizeAfterProbe[0],
      height: sizeAfterProbe[1],
    },
    contentAfterProbeDip: {
      width: contentAfterProbe[0],
      height: contentAfterProbe[1],
    },
    sizeAfterProbePhysical: physicalAfter,
    productMinPhysical: {
      width: MIN_PHYSICAL_WIDTH,
      height: MIN_PHYSICAL_HEIGHT,
    },
    assertions: {
      minDipMatches,
      clampedToMinDip,
      physicalFloorHeld,
    },
    passed: minDipMatches && clampedToMinDip && physicalFloorHeld,
  };

  const reportPath = path.join(artifactDir, "min-size-verification.json");
  await writeJson(reportPath, report);
  // eslint-disable-next-line no-console
  console.log(`min-size report: ${reportPath}`);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(report, null, 2));

  return report.passed ? 0 : 1;
}

async function captureNamedScreenshot(
  win: BrowserWindow,
  fileName: string,
): Promise<void> {
  const artifactDir = resolveArtifactDir();
  await fs.mkdir(artifactDir, { recursive: true });
  const pngPath = path.join(artifactDir, fileName);
  try {
    const image = await win.capturePage();
    const png = image.toPNG();
    if (png.byteLength > 0) {
      await fs.writeFile(pngPath, png);
      // eslint-disable-next-line no-console
      console.log(`screenshot: ${pngPath} (${png.byteLength} bytes via capturePage)`);
      return;
    }
    // eslint-disable-next-line no-console
    console.warn("capturePage returned empty PNG; prefer scripts/verify-linux.sh X11 import");
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn("capturePage failed; prefer scripts/verify-linux.sh X11 import", error);
  }
}

/**
 * Test-only effective width. Product min stays 480×320 physical on normal launches.
 * 390 and 320 sit below that floor at scale 1, so the harness lowers minSize only here.
 */
async function applyTestLayoutWidth(win: BrowserWindow, width: number): Promise<void> {
  const min = win.getMinimumSize();
  win.setMinimumSize(Math.min(width, min[0] ?? width), min[1] ?? 320);
  win.setContentSize(width, 960);
  await win.webContents.executeJavaScript(`
    document.documentElement.dataset.effectiveWidth = ${JSON.stringify(String(width))};
    window.dispatchEvent(new Event("resize"));
  `);
  await new Promise((resolve) => setTimeout(resolve, 250));
}

type LayoutProbe = {
  width: number;
  layout: string | null;
  columns: string;
  railVisible: boolean;
  stageVisible: boolean;
  overflowX: boolean;
  ghostClipped: boolean;
  guideActionCount: number;
  guideHasGhost: boolean;
  editTitle: string | null;
};

async function probeLayout(win: BrowserWindow, width: number): Promise<LayoutProbe> {
  return (await win.webContents.executeJavaScript(`
    (() => {
      const layout = document.querySelector(".planning-layout");
      const rail = document.querySelector("[data-testid='planning-list']");
      const stage = document.querySelector("[data-testid='planning-detail']");
      const ghost = document.querySelector("[data-testid='ghost-region']");
      const guideAction = document.querySelector("[data-testid='guide-action']");
      const title = document.getElementById("edit-title");
      const railBox = rail instanceof HTMLElement ? rail.getBoundingClientRect() : null;
      const stageBox = stage instanceof HTMLElement ? stage.getBoundingClientRect() : null;
      const ghostBox = ghost instanceof HTMLElement ? ghost.getBoundingClientRect() : null;
      const visible = (box) => !!box && box.width > 0 && box.height > 0;
      return {
        width: ${width},
        layout: document.documentElement.dataset.layout || null,
        columns: layout ? getComputedStyle(layout).gridTemplateColumns : "",
        railVisible: visible(railBox),
        stageVisible: visible(stageBox),
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        ghostClipped: !!(ghostBox && (ghostBox.right > window.innerWidth + 1 || ghostBox.left < -1)),
        guideActionCount: document.querySelectorAll("[data-testid='guide-action']").length,
        guideHasGhost: !!document.querySelector("#guide-view [data-testid='ghost-region'], #guide-view .ghost-region"),
        editTitle: title instanceof HTMLInputElement ? title.value : null,
      };
    })()
  `)) as LayoutProbe;
}

async function runNarrowLayoutCheck(
  win: BrowserWindow,
  appController: DesktopAppController,
): Promise<number> {
  const probes: Record<string, LayoutProbe> = {};

  appController.setMode("planning");
  const routeId =
    appController.snapshot().planning.selectedRouteId ??
    appController.snapshot().execution.activeRouteId;
  if (routeId) {
    appController.selectRoute(routeId);
  }
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 300));

  await applyTestLayoutWidth(win, 960);
  probes.desktop = await probeLayout(win, 960);

  await applyTestLayoutWidth(win, 720);
  probes.compact = await probeLayout(win, 720);

  for (const width of [390, 320] as const) {
    await applyTestLayoutWidth(win, width);
    await win.webContents.executeJavaScript(`
      (() => {
        const back = document.querySelector("[data-action='layout-back']");
        if (back instanceof HTMLElement) back.click();
      })()
    `);
    await new Promise((resolve) => setTimeout(resolve, 150));
    probes[`list-${width}`] = await probeLayout(win, width);
    await win.webContents.executeJavaScript(`
      (() => {
        const row = document.querySelector("[data-action='select-route']");
        if (row instanceof HTMLElement) row.click();
      })()
    `);
    await new Promise((resolve) => setTimeout(resolve, 250));
    probes[`detail-${width}`] = await probeLayout(win, width);
  }

  appController.beginEditRoute();
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 250));
  await applyTestLayoutWidth(win, 320);
  const marker = `窄窗草稿-${Date.now()}`;
  await win.webContents.executeJavaScript(`
    (() => {
      const title = document.getElementById("edit-title");
      if (title instanceof HTMLInputElement) title.value = ${JSON.stringify(marker)};
      const toggle = document.querySelector("[data-action='toggle-step']");
      if (toggle instanceof HTMLElement) toggle.click();
    })()
  `);
  await new Promise((resolve) => setTimeout(resolve, 200));
  probes.edit320 = await probeLayout(win, 320);

  appController.cancelEditRoute();
  appController.setMode("guide");
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 250));
  await applyTestLayoutWidth(win, 320);
  probes.guide320 = await probeLayout(win, 320);

  const desktopCols = probes.desktop.columns.trim().split(/\s+/).filter(Boolean);
  const compactCols = probes.compact.columns.trim().split(/\s+/).filter(Boolean);
  const assertions = {
    desktopBand: probes.desktop.layout === layoutBand(960) && desktopCols.length >= 2,
    desktopBothPanes: probes.desktop.railVisible && probes.desktop.stageVisible,
    compactBand: probes.compact.layout === layoutBand(720) && compactCols.length === 1,
    compactStacked: probes.compact.railVisible && probes.compact.stageVisible,
    sequentialList390: probes["list-390"]?.layout === "sequential" && probes["list-390"]?.railVisible && !probes["list-390"]?.stageVisible,
    sequentialDetail390: probes["detail-390"]?.stageVisible && !probes["detail-390"]?.railVisible,
    sequentialList320: probes["list-320"]?.layout === "sequential" && probes["list-320"]?.railVisible && !probes["list-320"]?.stageVisible,
    sequentialDetail320: probes["detail-320"]?.stageVisible && !probes["detail-320"]?.railVisible,
    ghost320Unclipped: probes["detail-320"]?.ghostClipped === false,
    noOverflow320: probes["detail-320"]?.overflowX === false,
    draftKept: probes.edit320.editTitle === marker,
    guideOneAction: probes.guide320.guideActionCount === 1,
    guideNoGhost: probes.guide320.guideHasGhost === false,
  };
  const passed = Object.values(assertions).every(Boolean);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ check: "narrow-layout", probes, assertions, passed }, null, 2));
  return passed ? 0 : 1;
}

async function runStep8Screenshots(
  win: BrowserWindow,
  appController: DesktopAppController,
): Promise<void> {
  const push = async () => {
    win.webContents.send("daily:snapshot", appController.snapshot());
    await new Promise((resolve) => setTimeout(resolve, 350));
  };

  for (const width of [720, 390, 320] as const) {
    await applyTestLayoutWidth(win, width);

    appController.closeAiSettings();
    appController.cancelCapture();
    appController.cancelEditRoute();
    appController.setMode("planning");
    await push();
    if (width <= 390) {
      await win.webContents.executeJavaScript(`
        (() => {
          const back = document.querySelector("[data-action='layout-back']");
          if (back instanceof HTMLElement) back.click();
        })()
      `);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    await captureNamedScreenshot(win, `${width}-planning.png`);

    const selected =
      appController.snapshot().planning.selectedRouteId ??
      appController.snapshot().execution.activeRouteId;
    if (selected) {
      appController.selectRoute(selected);
    }
    await push();
    if (width <= 390) {
      await win.webContents.executeJavaScript(`
        (() => {
          const row = document.querySelector("[data-action='select-route']");
          if (row instanceof HTMLElement) row.click();
        })()
      `);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await win.webContents.executeJavaScript(`
      (() => {
        const ghost = document.querySelector("[data-testid='ghost-region']");
        if (ghost instanceof HTMLElement) ghost.scrollIntoView({ block: "nearest" });
      })()
    `);
    await new Promise((resolve) => setTimeout(resolve, 150));
    await captureNamedScreenshot(win, `${width}-planning-detail.png`);

    appController.beginEditRoute();
    await push();
    await captureNamedScreenshot(win, `${width}-planning-edit.png`);
    appController.cancelEditRoute();

    appController.setMode("guide");
    await push();
    await captureNamedScreenshot(win, `${width}-guide.png`);

    appController.openCapture();
    await push();
    await captureNamedScreenshot(win, `${width}-capture.png`);
    appController.cancelCapture();

    appController.setMode("planning");
    appController.openAiSettings();
    await push();
    await captureNamedScreenshot(win, `${width}-ai-settings.png`);
    appController.closeAiSettings();
  }
}

async function waitForWindowReady(win: BrowserWindow): Promise<void> {
  await Promise.all([
    new Promise<void>((resolve) => {
      if (win.isVisible()) {
        resolve();
        return;
      }
      win.once("ready-to-show", () => resolve());
    }),
    new Promise<void>((resolve) => {
      if (!win.webContents.isLoading()) {
        resolve();
        return;
      }
      win.webContents.once("did-finish-load", () => resolve());
    }),
  ]);
  await new Promise((resolve) => setTimeout(resolve, 600));
}

/**
 * Drive the real renderer: edit fields, expand/collapse, accept a background
 * snapshot, and assert unsaved text survives until 保存 / 取消.
 */
async function runEditDraftPreservationCheck(
  win: BrowserWindow,
  appController: DesktopAppController,
): Promise<number> {
  appController.setMode("planning");
  const routeId = appController.snapshot().planning.selectedRouteId
    ?? appController.snapshot().execution.activeRouteId;
  if (!routeId) {
    // eslint-disable-next-line no-console
    console.error("check-edit-drafts: no route to edit");
    return 1;
  }
  appController.selectRoute(routeId);
  appController.beginEditRoute();
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 400));

  const markerTitle = `草稿标题-${Date.now()}`;
  const markerAction = `草稿动作-${Date.now()}`;

  type DraftProbe = {
    beforeToggle: { title: string; action: string; stepId: string };
    afterToggle: { title: string; action: string };
    afterSnapshot: { title: string; action: string };
    afterCancel: { editing: boolean; titleVisible: boolean };
  };

  const probe = await win.webContents.executeJavaScript(`
    (() => {
      const title = document.getElementById("edit-title");
      const firstCard = document.querySelector(".step-card[data-step-id]");
      const action = firstCard?.querySelector('input[data-field="action"]');
      const toggle = firstCard?.querySelector('[data-action="toggle-step"]');
      if (!(title instanceof HTMLInputElement) || !(action instanceof HTMLInputElement) || !(toggle instanceof HTMLElement)) {
        throw new Error("edit controls missing");
      }
      const stepId = firstCard.getAttribute("data-step-id") || "";
      title.value = ${JSON.stringify(markerTitle)};
      action.value = ${JSON.stringify(markerAction)};
      const beforeToggle = { title: title.value, action: action.value, stepId };
      toggle.click();
      const titleAfter = document.getElementById("edit-title");
      const cardAfter = document.querySelector('.step-card[data-step-id="' + stepId + '"]');
      const actionAfter = cardAfter?.querySelector('input[data-field="action"]');
      const afterToggle = {
        title: titleAfter instanceof HTMLInputElement ? titleAfter.value : "",
        action: actionAfter instanceof HTMLInputElement ? actionAfter.value : "",
      };
      return { beforeToggle, afterToggle, afterSnapshot: { title: "", action: "" }, afterCancel: { editing: true, titleVisible: true } };
    })()
  `) as DraftProbe;

  // Background AI / IPC snapshot while still editing the same route.
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 300));

  const afterSnapshot = await win.webContents.executeJavaScript(`
    (() => {
      const title = document.getElementById("edit-title");
      const card = document.querySelector('.step-card[data-step-id="${probe.beforeToggle.stepId}"]');
      const action = card?.querySelector('input[data-field="action"]');
      return {
        title: title instanceof HTMLInputElement ? title.value : "",
        action: action instanceof HTMLInputElement ? action.value : "",
      };
    })()
  `) as DraftProbe["afterSnapshot"];
  probe.afterSnapshot = afterSnapshot;

  // 取消 must discard unsaved text.
  await win.webContents.executeJavaScript(`
    (() => {
      const cancel = document.querySelector('[data-action="cancel-edit"]');
      if (cancel instanceof HTMLElement) cancel.click();
    })()
  `);
  await new Promise((resolve) => setTimeout(resolve, 400));

  const afterCancel = await win.webContents.executeJavaScript(`
    (() => {
      const title = document.getElementById("edit-title");
      const heading = document.querySelector('[data-testid="route-detail-title"]');
      return {
        editing: !!title,
        titleVisible: heading instanceof HTMLElement && heading.textContent.includes(${JSON.stringify(markerTitle)}),
      };
    })()
  `) as DraftProbe["afterCancel"];
  probe.afterCancel = afterCancel;

  const toggleOk =
    probe.afterToggle.title === markerTitle && probe.afterToggle.action === markerAction;
  const snapshotOk =
    probe.afterSnapshot.title === markerTitle && probe.afterSnapshot.action === markerAction;
  const cancelOk = !probe.afterCancel.editing && !probe.afterCancel.titleVisible;
  const passed = toggleOk && snapshotOk && cancelOk;

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        check: "edit-draft-preservation",
        markerTitle,
        markerAction,
        probe,
        assertions: { toggleOk, snapshotOk, cancelOk },
        passed,
      },
      null,
      2,
    ),
  );

  return passed ? 0 : 1;
}

/**
 * Drive the real renderer: open the drop-slot gap, drop into that gap (not on
 * the card), and assert reorder + draft preservation for both directions.
 */
async function runDragGapCheck(
  win: BrowserWindow,
  appController: DesktopAppController,
): Promise<number> {
  appController.setMode("planning");
  const routeId =
    appController.snapshot().planning.selectedRouteId ??
    appController.snapshot().execution.activeRouteId;
  if (!routeId) {
    // eslint-disable-next-line no-console
    console.error("check-drag-gap: no route to edit");
    return 1;
  }
  appController.selectRoute(routeId);
  appController.beginEditRoute();
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 400));

  const stepCount = appController.snapshot().planning.routeDetail?.steps.length ?? 0;
  if (stepCount < 3) {
    // eslint-disable-next-line no-console
    console.error(`check-drag-gap: need ≥3 steps, got ${stepCount}`);
    return 1;
  }

  type GapTrial = {
    name: string;
    orderBefore: string[];
    orderAfter: string[];
    gapHitStepCard: boolean;
    gapTargetTag: string | null;
    draftTitle: string;
    draftAction: string;
    draftTitleAfter: string;
    draftActionAfter: string;
    expectedOrder: string[];
  };

  const probe = await win.webContents.executeJavaScript(`
    (async () => {
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      function orderIds() {
        return [...document.querySelectorAll(".step-card[data-step-id]")].map(
          (card) => card.getAttribute("data-step-id"),
        );
      }

      function readDraft(stepId) {
        const title = document.getElementById("edit-title");
        const card = document.querySelector('.step-card[data-step-id="' + stepId + '"]');
        const action = card?.querySelector('input[data-field="action"]');
        return {
          title: title instanceof HTMLInputElement ? title.value : "",
          action: action instanceof HTMLInputElement ? action.value : "",
        };
      }

      async function dropIntoGap(fromIndex, targetIndex, markerTitle, markerAction) {
        const cards = [...document.querySelectorAll(".step-card[data-step-id]")];
        const from = cards[fromIndex];
        const target = cards[targetIndex];
        if (!(from instanceof HTMLElement) || !(target instanceof HTMLElement)) {
          throw new Error("cards missing for gap drop");
        }
        const orderBefore = orderIds();
        const fromId = from.getAttribute("data-step-id");
        const title = document.getElementById("edit-title");
        const action = from.querySelector('input[data-field="action"]');
        if (!(title instanceof HTMLInputElement) || !(action instanceof HTMLInputElement)) {
          throw new Error("edit inputs missing");
        }
        title.value = markerTitle;
        action.value = markerAction;

        // Mirror controller.reorderStep: splice out, then insert at toIndex.
        const expectedOrder = (() => {
          const copy = orderBefore.slice();
          const [item] = copy.splice(fromIndex, 1);
          copy.splice(targetIndex, 0, item);
          return copy;
        })();

        const dt = new DataTransfer();
        from.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const targetRect = target.getBoundingClientRect();
        target.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: targetRect.left + 12,
            clientY: targetRect.top + 8,
            dataTransfer: dt,
          }),
        );
        await sleep(40);

        const slotted = document.querySelector(".step-card.drop-slot");
        if (!(slotted instanceof HTMLElement)) {
          throw new Error("drop-slot not opened");
        }
        const slottedRect = slotted.getBoundingClientRect();
        const gapX = slottedRect.left + 24;
        const gapY = slottedRect.top - 14;
        const gapTarget = document.elementFromPoint(gapX, gapY);
        const gapHitStepCard = !!(
          gapTarget instanceof HTMLElement && gapTarget.closest(".step-card[data-step-id]")
        );
        if (!(gapTarget instanceof HTMLElement)) {
          throw new Error("no element in drop gap at " + gapX + "," + gapY);
        }
        gapTarget.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: gapX,
            clientY: gapY,
            dataTransfer: dt,
          }),
        );
        gapTarget.dispatchEvent(
          new DragEvent("drop", {
            bubbles: true,
            cancelable: true,
            clientX: gapX,
            clientY: gapY,
            dataTransfer: dt,
          }),
        );
        from.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        await sleep(600);

        const draftAfter = readDraft(fromId);
        return {
          orderBefore,
          orderAfter: orderIds(),
          gapHitStepCard,
          gapTargetTag: gapTarget.tagName,
          draftTitle: markerTitle,
          draftAction: markerAction,
          draftTitleAfter: draftAfter.title,
          draftActionAfter: draftAfter.action,
          expectedOrder,
        };
      }

      async function cancelLeavesOrder() {
        const cards = [...document.querySelectorAll(".step-card[data-step-id]")];
        const orderBefore = orderIds();
        const from = cards[0];
        const target = cards[1];
        const dt = new DataTransfer();
        from.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const rect = target.getBoundingClientRect();
        target.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + 12,
            clientY: rect.top + 8,
            dataTransfer: dt,
          }),
        );
        await sleep(40);
        from.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        await sleep(200);
        return { orderBefore, orderAfter: orderIds() };
      }

      async function dropOutsideLeavesOrder() {
        const cards = [...document.querySelectorAll(".step-card[data-step-id]")];
        const orderBefore = orderIds();
        const from = cards[0];
        const target = cards[1];
        const dt = new DataTransfer();
        from.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const rect = target.getBoundingClientRect();
        target.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + 12,
            clientY: rect.top + 8,
            dataTransfer: dt,
          }),
        );
        await sleep(40);
        const outside = document.querySelector(".planning-toolbar") || document.body;
        outside.dispatchEvent(
          new DragEvent("drop", {
            bubbles: true,
            cancelable: true,
            clientX: 8,
            clientY: 8,
            dataTransfer: dt,
          }),
        );
        from.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        await sleep(200);
        return { orderBefore, orderAfter: orderIds() };
      }

      const down = await dropIntoGap(0, 1, "GAP-DOWN-TITLE", "GAP-DOWN-ACTION");
      down.name = "down-into-gap";
      return { down };
    })()
  `) as { down: GapTrial };

  // Re-enter edit for up / cancel / outside on a clean order from the controller snapshot.
  appController.cancelEditRoute();
  appController.beginEditRoute();
  win.webContents.send("daily:snapshot", appController.snapshot());
  await new Promise((resolve) => setTimeout(resolve, 400));

  const rest = await win.webContents.executeJavaScript(`
    (async () => {
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      function orderIds() {
        return [...document.querySelectorAll(".step-card[data-step-id]")].map(
          (card) => card.getAttribute("data-step-id"),
        );
      }
      function readDraft(stepId) {
        const title = document.getElementById("edit-title");
        const card = document.querySelector('.step-card[data-step-id="' + stepId + '"]');
        const action = card?.querySelector('input[data-field="action"]');
        return {
          title: title instanceof HTMLInputElement ? title.value : "",
          action: action instanceof HTMLInputElement ? action.value : "",
        };
      }
      async function dropIntoGap(fromIndex, targetIndex, markerTitle, markerAction) {
        const cards = [...document.querySelectorAll(".step-card[data-step-id]")];
        const from = cards[fromIndex];
        const target = cards[targetIndex];
        const orderBefore = orderIds();
        const fromId = from.getAttribute("data-step-id");
        const title = document.getElementById("edit-title");
        const action = from.querySelector('input[data-field="action"]');
        title.value = markerTitle;
        action.value = markerAction;
        const expectedOrder = (() => {
          const copy = orderBefore.slice();
          const [item] = copy.splice(fromIndex, 1);
          copy.splice(targetIndex, 0, item);
          return copy;
        })();
        const dt = new DataTransfer();
        from.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const targetRect = target.getBoundingClientRect();
        target.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: targetRect.left + 12,
            clientY: targetRect.top + 8,
            dataTransfer: dt,
          }),
        );
        await sleep(40);
        const slotted = document.querySelector(".step-card.drop-slot");
        const slottedRect = slotted.getBoundingClientRect();
        const gapX = slottedRect.left + 24;
        const gapY = slottedRect.top - 14;
        const gapTarget = document.elementFromPoint(gapX, gapY);
        const gapHitStepCard = !!(
          gapTarget instanceof HTMLElement && gapTarget.closest(".step-card[data-step-id]")
        );
        gapTarget.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: gapX,
            clientY: gapY,
            dataTransfer: dt,
          }),
        );
        gapTarget.dispatchEvent(
          new DragEvent("drop", {
            bubbles: true,
            cancelable: true,
            clientX: gapX,
            clientY: gapY,
            dataTransfer: dt,
          }),
        );
        from.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        await sleep(600);
        const draftAfter = readDraft(fromId);
        return {
          name: "up-into-gap",
          orderBefore,
          orderAfter: orderIds(),
          gapHitStepCard,
          gapTargetTag: gapTarget && gapTarget.tagName,
          draftTitle: markerTitle,
          draftAction: markerAction,
          draftTitleAfter: draftAfter.title,
          draftActionAfter: draftAfter.action,
          expectedOrder,
        };
      }
      async function cancelLeavesOrder() {
        const cards = [...document.querySelectorAll(".step-card[data-step-id]")];
        const orderBefore = orderIds();
        const from = cards[0];
        const target = cards[1];
        const dt = new DataTransfer();
        from.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const rect = target.getBoundingClientRect();
        target.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + 12,
            clientY: rect.top + 8,
            dataTransfer: dt,
          }),
        );
        await sleep(40);
        from.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        await sleep(200);
        return { orderBefore, orderAfter: orderIds() };
      }
      async function dropOutsideLeavesOrder() {
        const cards = [...document.querySelectorAll(".step-card[data-step-id]")];
        const orderBefore = orderIds();
        const from = cards[0];
        const target = cards[1];
        const dt = new DataTransfer();
        from.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const rect = target.getBoundingClientRect();
        target.dispatchEvent(
          new DragEvent("dragover", {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + 12,
            clientY: rect.top + 8,
            dataTransfer: dt,
          }),
        );
        await sleep(40);
        const outside = document.querySelector(".planning-toolbar") || document.body;
        outside.dispatchEvent(
          new DragEvent("drop", {
            bubbles: true,
            cancelable: true,
            clientX: 8,
            clientY: 8,
            dataTransfer: dt,
          }),
        );
        from.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        await sleep(200);
        return { orderBefore, orderAfter: orderIds() };
      }

      const up = await dropIntoGap(2, 1, "GAP-UP-TITLE", "GAP-UP-ACTION");
      const cancel = await cancelLeavesOrder();
      // Fresh order after cancel-drag (no reorder). Outside drop next.
      const outside = await dropOutsideLeavesOrder();
      return { up, cancel, outside };
    })()
  `) as {
    up: GapTrial;
    cancel: { orderBefore: string[]; orderAfter: string[] };
    outside: { orderBefore: string[]; orderAfter: string[] };
  };

  const downOk =
    JSON.stringify(probe.down.orderAfter) === JSON.stringify(probe.down.expectedOrder) &&
    probe.down.draftTitleAfter === probe.down.draftTitle &&
    probe.down.draftActionAfter === probe.down.draftAction;
  const upOk =
    JSON.stringify(rest.up.orderAfter) === JSON.stringify(rest.up.expectedOrder) &&
    rest.up.draftTitleAfter === rest.up.draftTitle &&
    rest.up.draftActionAfter === rest.up.draftAction;
  const cancelOk = JSON.stringify(rest.cancel.orderBefore) === JSON.stringify(rest.cancel.orderAfter);
  const outsideOk =
    JSON.stringify(rest.outside.orderBefore) === JSON.stringify(rest.outside.orderAfter);
  const passed = downOk && upOk && cancelOk && outsideOk;

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        check: "drag-gap-drop",
        down: probe.down,
        up: rest.up,
        cancel: rest.cancel,
        outside: rest.outside,
        assertions: { downOk, upOk, cancelOk, outsideOk },
        passed,
      },
      null,
      2,
    ),
  );

  return passed ? 0 : 1;
}

function resolveAssistantApiPort(): number {
  const raw = process.env.DAILY_ASSISTANT_API_PORT?.trim();
  if (!raw) {
    return 0;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("Invalid DAILY_ASSISTANT_API_PORT.");
  }
  return port;
}

async function runAssistantApiCheck(
  win: BrowserWindow,
  appController: DesktopAppController,
  api: AssistantApi,
): Promise<number> {
  const { url, token } = JSON.parse(await fs.readFile(api.connectionFile, "utf8")) as {
    url: string;
    token: string;
  };
  const auth = { authorization: `Bearer ${token}` };
  const post = (body: unknown) =>
    fetch(`${url}/v1/suggestions`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 500));
  const show = async (mode: "guide" | "planning") => {
    win.webContents.send("daily:snapshot", appController.setMode(mode));
    await settle();
  };
  const probe = async () =>
    (await win.webContents.executeJavaScript(`
      (() => {
        const ghost = document.querySelector("#planning-view [data-testid='ghost-region']");
        return {
          planningGhost: ghost ? ghost.textContent : null,
          guideGhost: !!document.querySelector("#guide-view [data-testid='ghost-region']"),
          guideActions: document.querySelectorAll("[data-testid='guide-action']").length,
          guideText: document.querySelector("#guide-view")?.textContent ?? "",
        };
      })()
    `)) as { planningGhost: string | null; guideGhost: boolean; guideActions: number; guideText: string };

  const unauthorized = await fetch(`${url}/v1/current`);
  const current = (await (await fetch(`${url}/v1/current`, { headers: auth })).json()) as {
    route: { id: string } | null;
    currentStep: { id: string } | null;
  };
  const marker = "先把笔记窗口拖到前台";
  const submission = {
    routeId: current.route?.id,
    stepId: current.currentStep?.id,
    kind: "MicroSplit",
    payload: {
      candidates: [
        {
          actionText: marker,
          completionStandard: "窗口已在前台",
          doNotDo: "不要刷消息",
          isFiveMinuteStarter: true,
        },
      ],
    },
  };
  const whileOff = await post(submission);
  await appController.setAiInterventionEnabled(true);
  await appController.flushPendingInterventions();
  await show("planning");
  const before = appController.snapshot().execution;
  const created = await post(submission);
  await settle();
  const planning = await probe();
  await captureNamedScreenshot(win, "assistant-planning-ghost.png");
  await show("guide");
  const guide = await probe();
  await captureNamedScreenshot(win, "assistant-guide-no-ghost.png");

  const assertions = {
    loopback: api.address === "127.0.0.1",
    unauthorized: unauthorized.status === 401,
    readsCurrent:
      current.route?.id === before.activeRouteId && current.currentStep?.id === before.currentStepId,
    refusedWhileOff: whileOff.status === 403,
    created: created.status === 201,
    planningShowsGhost: planning.planningGhost?.includes(marker) === true,
    guideNoGhost: !guide.guideGhost && !guide.guideText.includes(marker) && guide.guideActions === 1,
    executionUnchanged:
      JSON.stringify(appController.snapshot().execution) === JSON.stringify(before),
  };
  const passed = Object.values(assertions).every(Boolean);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ check: "assistant-api", assertions, passed }, null, 2));
  return passed ? 0 : 1;
}

app.whenReady().then(async () => {
  const databasePath = resolveDatabasePath();
  await fs.mkdir(path.dirname(databasePath), { recursive: true });
  const userDataDir = app.getPath("userData");
  await fs.mkdir(userDataDir, { recursive: true });
  const aiConfig = await loadAiProviderConfig(userDataDir);
  controller = new DesktopAppController(SqliteStateStore.forPath(databasePath), {
    secrets: createElectronSafeStorageSecretStore(userDataDir),
    config: aiConfig,
    persistConfig: (config) => saveAiProviderConfig(userDataDir, config),
  });
  await controller.load();
  if (ghostDemoSeed) {
    await controller.seedGhostDemo();
  } else if (demoSeed) {
    await controller.seedDemo();
  }
  if (screenshotStep7 && controller) {
    await controller.createRoute({
      title: "周末整理书桌",
      steps: [
        {
          action: "把桌面文件分成三堆",
          completionStandard: "桌上只剩正在用的东西",
          doNotDo: "不要开始整理柜子",
        },
      ],
    });
    await controller.createRoute({
      title: "给绿萝浇水",
      steps: [
        {
          action: "拿起喷壶走到窗边",
          completionStandard: "土面微湿",
          doNotDo: "不要顺便修剪",
        },
      ],
    });
    const activeId = controller.snapshot().execution.activeRouteId;
    if (activeId) {
      controller.selectRoute(activeId);
    }
  }
  if (screenshotStep6) {
    const isolatedKey = process.env.DAILY_AI_SCREENSHOT_KEY?.trim() || "linux-screenshot-isolated-key";
    const saved = await controller.saveApiKey(isolatedKey);
    if (saved.statusIsError || !saved.apiKeyConfigured) {
      // eslint-disable-next-line no-console
      console.error("screenshot-step6: failed to save API key into safeStorage", saved.statusMessage);
      app.exit(1);
      return;
    }
    await controller.saveAiProviderConfig(aiConfig.endpoint, aiConfig.model);
    // GuideStepShown closes cold start; edit enough times to open Stall for a real provider ghost.
    const routeId = controller.snapshot().execution.activeRouteId;
    if (routeId) {
      const route = controller.session.state.route(routeId);
      const base = new Date("2026-12-16T08:00:00.000Z");
      for (let i = 0; i < 3; i++) {
        await controller.saveRoute(
          {
            routeId,
            title: route.title,
            steps: route.steps.map((step, index) => ({
              id: step.id,
              action: index === 0 ? `${route.steps[0]!.action}·${i}` : step.action,
              completionStandard: step.completionStandard,
              doNotDo: step.doNotDo,
              fallbackAction: step.fallbackAction,
              isCompleted: step.isCompleted,
            })),
          },
          new Date(base.getTime() + (i + 1) * 1000),
        );
      }
      await controller.flushPendingInterventions();
    }
    await controller.setAiInterventionEnabled(true);
    await controller.flushPendingInterventions();
    controller.openAiSettings();
  }
  if (initialMode === "planning") {
    controller.setMode("planning");
    await controller.preparePlanningSuggestions();
    await controller.flushPendingInterventions();
  }

  registerDesktopIpc(controller, () => mainWindow);
  if (assistantApiEnabled) {
    try {
      assistantApi = await startAssistantApi({
        host: controller.assistantHost(),
        connectionDir: userDataDir,
        port: resolveAssistantApiPort(),
      });
      // eslint-disable-next-line no-console
      console.log(`assistant api: connection file ${assistantApi.connectionFile}`);
    } catch {
      // eslint-disable-next-line no-console
      console.error("assistant api: failed to start");
    }
  }
  mainWindow = createWindow();
  await waitForWindowReady(mainWindow);

  let exitCode = 0;
  try {
    if (checkEditDrafts && controller) {
      exitCode = await runEditDraftPreservationCheck(mainWindow, controller);
    } else if (checkDragGap && controller) {
      exitCode = await runDragGapCheck(mainWindow, controller);
    } else if (checkNarrowLayout && controller) {
      exitCode = await runNarrowLayoutCheck(mainWindow, controller);
    } else if (checkAssistantApi && controller) {
      exitCode = assistantApi ? await runAssistantApiCheck(mainWindow, controller, assistantApi) : 1;
    } else if (screenshotStep8 && controller) {
      await runStep8Screenshots(mainWindow, controller);
    } else if (screenshotStep7 && controller) {
      controller.closeAiSettings();
      controller.setMode("planning");
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "planning-routes.png");

      const selected = controller.snapshot().planning.selectedRouteId;
      if (selected) {
        controller.selectRoute(selected);
      }
      controller.beginEditRoute();
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "planning-detail.png");
      controller.cancelEditRoute();

      controller.setMode("guide");
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "guide.png");

      controller.openCapture();
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "capture.png");
      controller.cancelCapture();

      controller.openAiSettings();
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "ai-settings.png");
    } else if (screenshotStep6 && controller) {
      controller.openAiSettings();
      controller.setMode("planning");
      if (controller.snapshot().planning.selectedRouteId) {
        controller.selectRoute(controller.snapshot().planning.selectedRouteId!);
      }
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "key-settings.png");

      controller.closeAiSettings();
      await controller.preparePlanningSuggestions();
      await controller.flushPendingInterventions();
      controller.setMode("planning");
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 800));
      await captureNamedScreenshot(mainWindow, "planning-with-ghosts.png");

      controller.setMode("guide");
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "guide-no-ghosts.png");
    } else if (screenshotStep5 && controller) {
      // Planning with AI on + injected pending ghosts
      controller.setMode("planning");
      if (controller.snapshot().planning.selectedRouteId) {
        controller.selectRoute(controller.snapshot().planning.selectedRouteId!);
      }
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "planning-with-ghosts.png");

      // Guide must show no ghost region
      controller.setMode("guide");
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 500));
      await captureNamedScreenshot(mainWindow, "guide-no-ghosts.png");
    } else if (screenshotStep4 && controller) {
      controller.setMode("guide");
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 400));
      await captureNamedScreenshot(mainWindow, "guide.png");

      controller.setMode("planning");
      if (controller.snapshot().planning.selectedRouteId) {
        controller.selectRoute(controller.snapshot().planning.selectedRouteId!);
      }
      mainWindow.webContents.send("daily:snapshot", controller.snapshot());
      await new Promise((resolve) => setTimeout(resolve, 400));
      await captureNamedScreenshot(mainWindow, "planning-route-detail.png");
    } else if (takeScreenshot || verifyMinSize) {
      await captureNamedScreenshot(mainWindow, "electron-window.png");
    }
    if (verifyMinSize) {
      exitCode = await runMinSizeVerification(mainWindow);
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error);
    exitCode = 1;
  }

  if (
    verifyMinSize ||
    takeScreenshot ||
    screenshotStep4 ||
    screenshotStep5 ||
    screenshotStep6 ||
    screenshotStep7 ||
    screenshotStep8 ||
    checkEditDrafts ||
    checkDragGap ||
    checkNarrowLayout ||
    checkAssistantApi
  ) {
    await assistantApi?.close();
    app.exit(exitCode);
    return;
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on("will-quit", (event) => {
  const api = assistantApi;
  if (!api) {
    return;
  }
  assistantApi = null;
  event.preventDefault();
  void api.close().finally(() => app.quit());
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
