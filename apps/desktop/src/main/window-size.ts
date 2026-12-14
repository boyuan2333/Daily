import { WindowPresentation } from "@daily/core";

/**
 * Electron BrowserWindow `minWidth` / `minHeight` are DIP (device-independent
 * pixels / CSS px), not physical pixels.
 *
 * Product requirement: minimum window is 480×320 **physical** pixels
 * (`WindowPresentation.MinPhysicalWidth/Height`).
 *
 * Conversion: dip = ceil(physical / scaleFactor)
 * - scaleFactor 1 (typical Linux xvfb cloud agent): 480×320 DIP = 480×320 physical
 * - scaleFactor 2: 240×160 DIP = 480×320 physical
 * - fractional factors (1.25 / 1.5): ceil so physical floor is never under-shot
 *
 * Limits:
 * - `getSize()` / `getMinimumSize()` return DIP; physical ≈ DIP × scaleFactor
 * - scaleFactor is per-display; moving across monitors may require re-applying
 *   the minimum via `display-metrics-changed` / `display-added`
 * - some Linux WMs approximate rather than hard-clamp resize; verification
 *   must assert both `getMinimumSize()` and post-`setSize` clamped size
 * - content area (`getContentSize`) can be smaller than outer frame size
 *   because of OS chrome; the product minimum applies to the outer window
 */
export function physicalPixelsToDip(
  physicalPixels: number,
  scaleFactor: number,
): number {
  if (!Number.isFinite(scaleFactor) || scaleFactor <= 0) {
    throw new Error(`Invalid display scaleFactor: ${scaleFactor}`);
  }
  return Math.ceil(physicalPixels / scaleFactor);
}

export function minWindowSizeDip(scaleFactor: number): {
  width: number;
  height: number;
} {
  return {
    width: physicalPixelsToDip(
      WindowPresentation.MinPhysicalWidth,
      scaleFactor,
    ),
    height: physicalPixelsToDip(
      WindowPresentation.MinPhysicalHeight,
      scaleFactor,
    ),
  };
}

export function dipToPhysicalPixels(
  dip: number,
  scaleFactor: number,
): number {
  if (!Number.isFinite(scaleFactor) || scaleFactor <= 0) {
    throw new Error(`Invalid display scaleFactor: ${scaleFactor}`);
  }
  return Math.round(dip * scaleFactor);
}

export const MIN_PHYSICAL_WIDTH = WindowPresentation.MinPhysicalWidth;
export const MIN_PHYSICAL_HEIGHT = WindowPresentation.MinPhysicalHeight;
