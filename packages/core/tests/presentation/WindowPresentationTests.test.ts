import { describe, expect, it } from "vitest";
import { WindowPresentation } from "../../src/presentation/window-presentation.js";

describe("WindowPresentationTests", () => {
  it("Initial_size_at_96_dpi_matches_the_logical_default_exactly", () => {
    const { width, height } = WindowPresentation.initialPhysicalSize(96, 1920, 1080);

    expect(width).toBe(960);
    expect(height).toBe(680);
  });

  it("Initial_size_at_120_dpi_scales_to_125_percent", () => {
    const { width, height } = WindowPresentation.initialPhysicalSize(120, 1920, 1080);

    expect(width).toBe(1200);
    expect(height).toBe(850);
  });

  it("Initial_size_at_144_dpi_scales_to_150_percent", () => {
    const { width, height } = WindowPresentation.initialPhysicalSize(144, 1920, 1080);

    expect(width).toBe(1440);
    expect(height).toBe(1020);
  });

  it("Initial_size_is_clamped_to_the_work_area_with_a_safety_margin", () => {
    const { width, height } = WindowPresentation.initialPhysicalSize(144, 1100, 900);

    expect(width).toBe(1100 - WindowPresentation.WorkAreaSafetyMargin);
    expect(height).toBe(900 - WindowPresentation.WorkAreaSafetyMargin);
    expect(width).toBeLessThanOrEqual(1100);
    expect(height).toBeLessThanOrEqual(900);
  });

  it("Initial_size_never_falls_below_the_minimum_window_size", () => {
    const { width, height } = WindowPresentation.initialPhysicalSize(96, 300, 200);

    expect(width).toBe(WindowPresentation.MinPhysicalWidth);
    expect(height).toBe(WindowPresentation.MinPhysicalHeight);
  });

  it("Initial_size_rounds_half_scaled_pixels_away_from_zero", () => {
    const { width, height } = WindowPresentation.initialPhysicalSize(126, 1920, 1080);

    expect(width).toBe(1260);
    expect(height).toBe(893);
  });

  it("Window_presentation_uses_a_compact_desktop_default_and_transient_status_lifetimes", () => {
    expect(WindowPresentation.DefaultWidth).toBe(960);
    expect(WindowPresentation.DefaultHeight).toBe(680);
    expect(WindowPresentation.statusLifetimeMs(false)).toBe(3000);
    expect(WindowPresentation.statusLifetimeMs(true)).toBe(5000);
  });
});