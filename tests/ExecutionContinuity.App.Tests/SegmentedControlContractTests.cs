using System.Text.RegularExpressions;
using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// UI-010 残余：所有分段控件统一为「灰底白滑块」。
/// 轨道：#F4F4F1、圆角 8、内边距 2、总高 32；选项：高 28、圆角 6；
/// 未选中透明 + 文字 #7C7C78，hover #EBEBE7；选中白底 #FFFFFF + 1px #E6E6E2 内描边 + 文字 #3A3A38 SemiBold。
/// 模式切换器（引导/规划）是本契约的参照，轨道 32 / 滑块 28。
/// </summary>
public sealed class SegmentedControlContractTests
{
    private static readonly string Root = Path.GetFullPath(
        Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));

    private static string MainWindowXaml =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));

    private static string MainWindowCode =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

    private static string AppResources =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "App.xaml"));

    private const string Track = "Background=\"#F4F4F1\" CornerRadius=\"8\" Padding=\"2\"";

    private static readonly string[] SegmentedOptionNames =
    [
        // 路线 / 任务流（Routes 与 Task flows 共享的一组，见 UI-015 去重）
        "RoutesListViewButton",
        "TaskFlowsListViewButton",
        // 按状态 / 按项目
        "RoutesByStatusButton",
        "RoutesByProjectButton",
        // 日历 / 列表
        "TasksCalendarButton",
        "TasksListButton",
        // 全部 / 未整理 / 已整理
        "InboxAllButton",
        "InboxUnorganizedButton",
        "InboxOrganizedButton",
        // 跟随系统 / 简体中文 / English
        "LanguageSystemButton",
        "LanguageChineseButton",
        "LanguageEnglishButton"
    ];

    private static string StyleBody(string key)
    {
        var resources = AppResources;
        var start = resources.IndexOf($"x:Key=\"{key}\"", StringComparison.Ordinal);
        Assert.True(start >= 0, $"style '{key}' not found in App.xaml");
        var end = resources.IndexOf("</Style>", start, StringComparison.Ordinal);
        Assert.True(end >= start, $"style '{key}' has no closing tag");
        var body = resources[start..end];
        var match = Regex.Match(body, "BasedOn=\"\\{StaticResource\\s+([^}]+)\\}\"");
        if (match.Success)
        {
            body += StyleBody(match.Groups[1].Value.Trim());
        }
        return body;
    }

    [Fact]
    public void Every_segmented_group_rides_one_grey_track_containing_each_option()
    {
        var xaml = MainWindowXaml;

        // 5 个分段组轨道（路线/任务流只出现一次：Routes 与 Task flows 共享一组，见 UI-015）。
        Assert.Equal(5, xaml.Split(Track).Length - 1);

        foreach (var name in SegmentedOptionNames)
        {
            var index = xaml.IndexOf($"x:Name=\"{name}\"", StringComparison.Ordinal);
            Assert.True(index >= 0, $"{name} should exist in MainWindow.xaml");
            Assert.Contains(Track, xaml[Math.Max(0, index - 1200)..index]);
        }
    }

    [Fact]
    public void Segmented_options_share_one_track_option_and_one_white_hairlined_thumb()
    {
        var xaml = MainWindowXaml;
        Assert.Equal(SegmentedOptionNames.Length, xaml.Split("Style=\"{StaticResource SegmentedOptionStyle}\"").Length - 1);
        // 选中态由代码按状态切换，不在 XAML 里写死。
        Assert.DoesNotContain("Style=\"{StaticResource SegmentedOptionSelectedStyle}\"", xaml);

        var unselected = StyleBody("SegmentedOptionStyle");
        Assert.Contains("<Setter Property=\"Background\" Value=\"Transparent\" />", unselected);
        Assert.Contains("<Setter Property=\"Foreground\" Value=\"#7C7C78\" />", unselected);
        Assert.Contains("<Setter Property=\"MinHeight\" Value=\"28\" />", unselected);
        Assert.Contains("CornerRadius=\"6\">", unselected);
        Assert.Contains("Value=\"#EBEBE7\"", unselected);

        var selected = StyleBody("SegmentedOptionSelectedStyle");
        Assert.Contains("<Setter Property=\"Background\" Value=\"#FFFFFF\" />", selected);
        Assert.Contains("<Setter Property=\"BorderBrush\" Value=\"#E6E6E2\" />", selected);
        Assert.Contains("<Setter Property=\"BorderThickness\" Value=\"1\" />", selected);
        Assert.Contains("<Setter Property=\"Foreground\" Value=\"#3A3A38\" />", selected);
        Assert.Contains("<Setter Property=\"FontWeight\" Value=\"SemiBold\" />", selected);
        Assert.Contains("<Setter Property=\"MinHeight\" Value=\"28\" />", selected);
        Assert.Contains("CornerRadius=\"6\">", selected);

        var code = MainWindowCode;
        Assert.Contains("SetSegmentedSelected", code);
        foreach (var name in SegmentedOptionNames)
        {
            Assert.Contains($"SetSegmentedSelected({name},", code);
        }
    }

    [Fact]
    public void Mode_switch_track_is_32_tall_and_its_sliding_thumb_is_28()
    {
        var xaml = MainWindowXaml;

        // 轨道 = Padding 2 + 内容 28 + Padding 2 = 32；滑块填充内容区即 28。外层轨道圆角 16，滑块与选项按钮 14。
        Assert.Contains("<Grid Width=\"200\" Height=\"28\">", xaml);
        Assert.Contains("<Button x:Name=\"GuideModeButton\" Width=\"100\" HorizontalAlignment=\"Left\" CornerRadius=\"14\"", xaml);
        Assert.Contains("<Button x:Name=\"PlanningModeButton\" Width=\"100\" HorizontalAlignment=\"Right\" CornerRadius=\"14\"", xaml);
        Assert.Equal(2, xaml.Split("MinHeight=\"28\"").Length - 1);
    }
}
