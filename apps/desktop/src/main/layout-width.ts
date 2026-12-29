/** Effective layout bands. User window min stays 480×320 physical. */
export const LAYOUT_DESKTOP_MIN = 721;
export const LAYOUT_SEQUENTIAL_MAX = 390;
export const LAYOUT_MIN = 320;

export type LayoutBand = "desktop" | "compact" | "sequential";

export function layoutBand(width: number): LayoutBand {
  if (!Number.isFinite(width) || width > 720) {
    return "desktop";
  }
  if (width > LAYOUT_SEQUENTIAL_MAX) {
    return "compact";
  }
  return "sequential";
}
