import type { AppState } from "../domain/models.js";
import type { StateStore } from "./state-store.js";

/** Loads through an inner store but rejects every write (C# FailSaveStateStore). */
export class FailSaveStateStore implements StateStore {
  constructor(private readonly inner: StateStore) {}

  load(): Promise<AppState> {
    return this.inner.load();
  }

  async save(_state: AppState): Promise<void> {
    throw new Error("Injected UI fixture write failure.");
  }
}
