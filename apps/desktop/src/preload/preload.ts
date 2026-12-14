/**
 * Preload is intentionally empty for step 3.
 * Renderer must not gain Node, filesystem, or storage access.
 * Future steps may expose a narrow IPC surface that only talks to
 * ExecutionSession in the main process — never a direct store API.
 */
import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("dailyShell", {
  shell: "electron-empty-window",
  step: 3,
});
