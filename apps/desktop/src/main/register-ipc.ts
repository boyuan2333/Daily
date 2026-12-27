import { ipcMain, type BrowserWindow } from "electron";
import {
  InboxFilter,
  PlanningDestination,
  type Id,
} from "@daily/core";
import type { DesktopAppController } from "./desktop-app-controller.js";
import type { DesktopSnapshot } from "./desktop-snapshot.js";
import { IpcChannels, type DesktopCommand } from "./ipc-channels.js";

export function registerDesktopIpc(
  controller: DesktopAppController,
  getWindow: () => BrowserWindow | null,
): void {
  const pushSnapshot = (snap: DesktopSnapshot): void => {
    const win = getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send("daily:snapshot", snap);
    }
  };
  controller.setSnapshotListener(pushSnapshot);

  ipcMain.handle(IpcChannels.getSnapshot, (): DesktopSnapshot => controller.snapshot());

  ipcMain.handle(
    IpcChannels.invoke,
    async (_event, command: DesktopCommand): Promise<DesktopSnapshot> => {
      const snap = await dispatch(controller, command);
      pushSnapshot(snap);
      return snap;
    },
  );
}

async function dispatch(
  controller: DesktopAppController,
  command: DesktopCommand,
): Promise<DesktopSnapshot> {
  switch (command.type) {
    case "setMode": {
      const snap = controller.setMode(command.mode);
      return command.mode === "planning" ? controller.preparePlanningSuggestions() : snap;
    }
    case "setPlanningDestination":
      return controller.setPlanningDestination(
        command.destination === "Inbox"
          ? PlanningDestination.Inbox
          : PlanningDestination.Routes,
      );
    case "setInboxFilter":
      return controller.setInboxFilter(InboxFilter[command.filter]);
    case "selectRoute": {
      const snap = controller.selectRoute(command.routeId as Id);
      return snap.statusIsError ? snap : controller.preparePlanningSuggestions();
    }
    case "selectCapture":
      return controller.selectCapture(command.captureId as Id);
    case "completeCurrentStep":
      return controller.completeCurrentStep();
    case "pause":
      return controller.pause(command.note ?? null);
    case "startFallback":
      return controller.startFallback();
    case "completeFallback":
      return controller.completeFallback();
    case "returnFromBlocked":
      return controller.returnFromBlocked();
    case "openCapture":
      return controller.openCapture();
    case "cancelCapture":
      return controller.cancelCapture();
    case "submitCapture":
      return controller.submitCapture(command.rawText);
    case "activateSelectedRoute":
      return controller.activateSelectedRoute(command.note ?? null);
    case "beginEditRoute":
      return controller.beginEditRoute();
    case "cancelEditRoute":
      return controller.cancelEditRoute();
    case "saveRoute":
      return controller.saveRoute({
        routeId: command.routeId as Id,
        title: command.title,
        steps: command.steps,
      });
    case "splitStep":
      return controller.splitStep(command.routeId as Id, command.stepId as Id);
    case "moveStep":
      return controller.moveStep(
        command.routeId as Id,
        command.stepId as Id,
        command.direction,
      );
    case "reorderStep":
      return controller.reorderStep(
        command.routeId as Id,
        command.stepId as Id,
        command.toIndex,
      );
    case "createRoute":
      return controller.createRoute(command);
    case "seedDemo":
      return controller.seedDemo();
    case "seedGhostDemo":
      return controller.seedGhostDemo();
    case "setAiInterventionEnabled":
      return controller.setAiInterventionEnabled(command.enabled);
    case "adoptPendingSuggestion":
      return controller.adoptPendingSuggestion(command.suggestionId as Id);
    case "strikePendingSuggestion":
      return controller.strikePendingSuggestion(command.suggestionId as Id);
    case "openAiSettings":
      return controller.openAiSettings();
    case "closeAiSettings":
      return controller.closeAiSettings();
    case "saveApiKey":
      return controller.saveApiKey(command.apiKey);
    case "clearApiKey":
      return controller.clearApiKey();
    case "saveAiProviderConfig":
      return controller.saveAiProviderConfig(command.endpoint, command.model);
    case "preparePlanningSuggestions":
      return controller.preparePlanningSuggestions();
    case "clearStatus":
      return controller.clearStatus();
    default:
      throw new Error(`Unknown desktop command: ${JSON.stringify(command)}`);
  }
}
