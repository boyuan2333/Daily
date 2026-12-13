function roundAwayFromZero(value: number): number {
  const abs = Math.abs(value);
  const floored = Math.floor(abs);
  const fraction = abs - floored;
  const rounded = fraction >= 0.5 ? floored + 1 : floored;
  return value < 0 ? -rounded : rounded;
}

export const WindowPresentation = {
  DefaultWidth: 960,
  DefaultHeight: 680,
  WorkAreaSafetyMargin: 32,
  MinPhysicalWidth: 480,
  MinPhysicalHeight: 320,

  initialPhysicalSize(
    dpi: number,
    workAreaWidth: number,
    workAreaHeight: number,
  ): { width: number; height: number } {
    const scale = dpi / 96.0;
    const scaledWidth = roundAwayFromZero(WindowPresentation.DefaultWidth * scale);
    const scaledHeight = roundAwayFromZero(WindowPresentation.DefaultHeight * scale);

    let width = Math.min(scaledWidth, workAreaWidth - WindowPresentation.WorkAreaSafetyMargin);
    let height = Math.min(scaledHeight, workAreaHeight - WindowPresentation.WorkAreaSafetyMargin);
    width = Math.max(width, WindowPresentation.MinPhysicalWidth);
    height = Math.max(height, WindowPresentation.MinPhysicalHeight);
    return { width, height };
  },

  statusLifetimeMs(isError: boolean): number {
    return (isError ? 5 : 3) * 1000;
  },
};
