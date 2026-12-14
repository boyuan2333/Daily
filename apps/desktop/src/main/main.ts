import {
  app,
  BrowserWindow,
  screen,
  type Display,
} from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs/promises";
import {
  dipToPhysicalPixels,
  MIN_PHYSICAL_HEIGHT,
  MIN_PHYSICAL_WIDTH,
  minWindowSizeDip,
} from "./window-size.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rendererIndex = path.join(__dirname, "../renderer/index.html");

const argv = process.argv.slice(2);
const verifyMinSize = argv.includes("--verify-min-size");
const takeScreenshot = argv.includes("--screenshot");

// Must be set before ready. Cloud Linux agents commonly need these.
if (process.platform === "linux") {
  app.commandLine.appendSwitch("no-sandbox");
  app.commandLine.appendSwitch("disable-gpu");
  app.commandLine.appendSwitch("disable-dev-shm-usage");
}

let mainWindow: BrowserWindow | null = null;

function resolveArtifactDir(): string {
  return (
    process.env.DAILY_DESKTOP_ARTIFACT_DIR?.trim() ||
    path.join(app.getPath("temp"), "daily-desktop-artifacts")
  );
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
    height: Math.max(680, min.height),
    minWidth: min.width,
    minHeight: min.height,
    show: false,
    title: "Daily",
    backgroundColor: "#f4f4f1",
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

  // Attempt to shrink below the physical minimum (in DIP).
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
    note: [
      "Electron minWidth/minHeight are DIP.",
      "Physical minimum is 480×320.",
      "dip = ceil(physical / scaleFactor).",
      "At scaleFactor=1, DIP equals physical pixels.",
    ].join(" "),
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

async function captureScreenshot(win: BrowserWindow): Promise<void> {
  const artifactDir = resolveArtifactDir();
  await fs.mkdir(artifactDir, { recursive: true });
  const pngPath = path.join(artifactDir, "electron-empty-window.png");
  try {
    const image = await win.capturePage();
    const png = image.toPNG();
    // Under some cloud /dev/shm setups capturePage returns an empty buffer.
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

app.whenReady().then(async () => {
  mainWindow = createWindow();

  await Promise.all([
    new Promise<void>((resolve) => {
      if (mainWindow?.isVisible()) {
        resolve();
        return;
      }
      mainWindow?.once("ready-to-show", () => resolve());
    }),
    new Promise<void>((resolve) => {
      if (!mainWindow) {
        resolve();
        return;
      }
      if (!mainWindow.webContents.isLoading()) {
        resolve();
        return;
      }
      mainWindow.webContents.once("did-finish-load", () => resolve());
    }),
  ]);

  // Give the compositor a beat before capture / size probes.
  await new Promise((resolve) => setTimeout(resolve, 500));

  let exitCode = 0;
  try {
    if (takeScreenshot || verifyMinSize) {
      await captureScreenshot(mainWindow);
    }
    if (verifyMinSize) {
      exitCode = await runMinSizeVerification(mainWindow);
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error);
    exitCode = 1;
  }

  if (verifyMinSize || takeScreenshot) {
    app.exit(exitCode);
    return;
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
