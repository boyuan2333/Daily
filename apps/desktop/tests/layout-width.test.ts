import { describe, expect, it } from "vitest";
import { layoutBand } from "../src/main/layout-width.js";

describe("layoutBand", () => {
  it("treats widths above 720 as desktop", () => {
    expect(layoutBand(721)).toBe("desktop");
    expect(layoutBand(960)).toBe("desktop");
  });

  it("treats 720 and widths down to 391 as compact", () => {
    expect(layoutBand(720)).toBe("compact");
    expect(layoutBand(480)).toBe("compact");
    expect(layoutBand(391)).toBe("compact");
  });

  it("treats 390 and 320 as sequential", () => {
    expect(layoutBand(390)).toBe("sequential");
    expect(layoutBand(320)).toBe("sequential");
  });
});
