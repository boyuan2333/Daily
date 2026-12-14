import { AppState } from "../domain/models.js";
import type { StateStore } from "./state-store.js";

/** In-memory store for unit tests. Production hosts use SqliteStateStore. */
export class MemoryStateStore implements StateStore {
  private state: AppState;

  constructor(initial: AppState = AppState.create()) {
    this.state = initial;
  }

  async load(): Promise<AppState> {
    return this.state;
  }

  async save(state: AppState): Promise<void> {
    this.state = state;
  }
}
