import { AppState } from "../domain/models.js";
import type { StateStore } from "./state-store.js";

/** Step-1 in-memory store. Durable SQLite (or equivalent) is roadmap step 2. */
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
