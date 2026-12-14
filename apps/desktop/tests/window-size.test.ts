import { describe, expect, it } from "vitest";
import {
  dipToPhysicalPixels,
  MIN_PHYSICAL_HEIGHT,
  MIN_PHYSICAL_WIDTH,
  minWindowSizeDip,
  physicalPixelsToDip,
} from "../src/main/window-size.js";

describe("window-size DIP conversion", () => {
  it("at scaleFactor 1, DIP equals the physical minimum", () => {
    expect(minWindowSizeDip(1)).toEqual({
      width: MIN_PHYSICAL_WIDTH,
      height: MIN_PHYSICAL_HEIGHT,
    });
  });

  it("at scaleFactor 2, DIP halves while physical floor stays 480×320", () => {
    const dip = minWindowSizeDip(2);
    expect(dip).toEqual({ width: 240, height: 160 });
    expect(dipToPhysicalPixels(dip.width, 2)).toBe(MIN_PHYSICAL_WIDTH);
    expect(dipToPhysicalPixels(dip.height, 2)).toBe(MIN_PHYSICAL_HEIGHT);
  });

  it("ceil keeps fractional scale factors from under-shooting physical min", () => {
    expect(physicalPixelsToDip(480, 1.25)).toBe(384);
    expect(physicalPixelsToDip(320, 1.25)).toBe(256);
    expect(dipToPhysicalPixels(384, 1.25)).toBeGreaterThanOrEqual(
      MIN_PHYSICAL_WIDTH,
    );
    expect(dipToPhysicalPixels(256, 1.25)).toBeGreaterThanOrEqual(
      MIN_PHYSICAL_HEIGHT,
    );

    expect(physicalPixelsToDip(480, 1.5)).toBe(320);
    expect(physicalPixelsToDip(320, 1.5)).toBe(214);
    expect(dipToPhysicalPixels(320, 1.5)).toBeGreaterThanOrEqual(
      MIN_PHYSICAL_WIDTH,
    );
    expect(dipToPhysicalPixels(214, 1.5)).toBeGreaterThanOrEqual(
      MIN_PHYSICAL_HEIGHT,
    );
  });

  it("rejects non-positive scale factors", () => {
    expect(() => physicalPixelsToDip(480, 0)).toThrow(/scaleFactor/);
    expect(() => minWindowSizeDip(-1)).toThrow(/scaleFactor/);
  });
});
