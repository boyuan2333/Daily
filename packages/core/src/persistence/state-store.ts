import type { AppState } from "../domain/models.js";

export interface StateStore {
  load(): Promise<AppState>;
  save(state: AppState): Promise<void>;
}
