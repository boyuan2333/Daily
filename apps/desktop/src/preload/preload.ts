import { contextBridge, ipcRenderer } from "electron";
import { IpcChannels, type DesktopCommand } from "../main/ipc-channels.js";
import type { DesktopSnapshot } from "../main/desktop-snapshot.js";

/**
 * Narrow bridge: renderer may invoke controller commands and read snapshots.
 * No filesystem, sqlite, or StateStore access is exposed.
 */
const dailyApi = {
  shell: "electron-guide-planning" as const,
  step: 4 as const,
  getSnapshot: (): Promise<DesktopSnapshot> =>
    ipcRenderer.invoke(IpcChannels.getSnapshot),
  invoke: (command: DesktopCommand): Promise<DesktopSnapshot> =>
    ipcRenderer.invoke(IpcChannels.invoke, command),
  onSnapshot: (listener: (snapshot: DesktopSnapshot) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, snapshot: DesktopSnapshot) => {
      listener(snapshot);
    };
    ipcRenderer.on("daily:snapshot", handler);
    return () => ipcRenderer.removeListener("daily:snapshot", handler);
  },
};

contextBridge.exposeInMainWorld("dailyApi", dailyApi);

export type DailyApi = typeof dailyApi;
