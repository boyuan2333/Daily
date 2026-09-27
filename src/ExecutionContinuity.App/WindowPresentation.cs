namespace ExecutionContinuity.App;

public static class WindowPresentation
{
    public const int DefaultWidth = 960;
    public const int DefaultHeight = 680;

    public const int WorkAreaSafetyMargin = 32;
    public const int MinPhysicalWidth = 480;
    public const int MinPhysicalHeight = 320;

    /// <summary>
    /// Computes the initial window size in physical pixels for the given monitor DPI,
    /// so the XAML layout receives the same logical (DIP) area at every display scale.
    /// The result is clamped to the monitor work area (minus a safety margin) and
    /// never falls below a sane minimum window size.
    /// </summary>
    public static (int Width, int Height) InitialPhysicalSize(int dpi, int workAreaWidth, int workAreaHeight)
    {
        var scale = dpi / 96.0;
        var scaledWidth = (int)Math.Round(DefaultWidth * scale, MidpointRounding.AwayFromZero);
        var scaledHeight = (int)Math.Round(DefaultHeight * scale, MidpointRounding.AwayFromZero);

        var width = Math.Min(scaledWidth, workAreaWidth - WorkAreaSafetyMargin);
        var height = Math.Min(scaledHeight, workAreaHeight - WorkAreaSafetyMargin);

        width = Math.Max(width, MinPhysicalWidth);
        height = Math.Max(height, MinPhysicalHeight);

        return (width, height);
    }

    public static TimeSpan StatusLifetime(bool isError) =>
        TimeSpan.FromSeconds(isError ? 5 : 3);
}
