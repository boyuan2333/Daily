using ExecutionContinuity.App;
using Xunit;

namespace ExecutionContinuity.App.Tests;

public sealed class WindowPresentationTests
{
    [Fact]
    public void Initial_size_at_96_dpi_matches_the_logical_default_exactly()
    {
        var (width, height) = WindowPresentation.InitialPhysicalSize(96, 1920, 1080);

        Assert.Equal(960, width);
        Assert.Equal(680, height);
    }

    [Fact]
    public void Initial_size_at_120_dpi_scales_to_125_percent()
    {
        var (width, height) = WindowPresentation.InitialPhysicalSize(120, 1920, 1080);

        Assert.Equal(1200, width);
        Assert.Equal(850, height);
    }

    [Fact]
    public void Initial_size_at_144_dpi_scales_to_150_percent()
    {
        var (width, height) = WindowPresentation.InitialPhysicalSize(144, 1920, 1080);

        Assert.Equal(1440, width);
        Assert.Equal(1020, height);
    }

    [Fact]
    public void Initial_size_is_clamped_to_the_work_area_with_a_safety_margin()
    {
        var (width, height) = WindowPresentation.InitialPhysicalSize(144, 1100, 900);

        Assert.Equal(1100 - WindowPresentation.WorkAreaSafetyMargin, width);
        Assert.Equal(900 - WindowPresentation.WorkAreaSafetyMargin, height);
        Assert.True(width <= 1100);
        Assert.True(height <= 900);
    }

    [Fact]
    public void Initial_size_never_falls_below_the_minimum_window_size()
    {
        var (width, height) = WindowPresentation.InitialPhysicalSize(96, 300, 200);

        Assert.Equal(WindowPresentation.MinPhysicalWidth, width);
        Assert.Equal(WindowPresentation.MinPhysicalHeight, height);
    }

    [Fact]
    public void Initial_size_rounds_half_scaled_pixels_away_from_zero()
    {
        var (width, height) = WindowPresentation.InitialPhysicalSize(126, 1920, 1080);

        Assert.Equal(1260, width);
        Assert.Equal(893, height);
    }
}
