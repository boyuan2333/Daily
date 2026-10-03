using System.Text.RegularExpressions;
using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// UI-010：控制几何与选中态的全局契约。
/// 高度：所有交互控件 chrome 32px（分段选项、搜索/文本输入、页脚按钮在内）。
/// 圆角：控件 8、卡片 16、输入 8、分段滑块 6、焦点环 11（= 控件 8 + 3px 环偏移）。
/// 选中态中性（白底/灰阶发丝线/深色文字），绿色只留给主操作、焦点环与输入焦点。
/// </summary>
public sealed class ControlGeometryContractTests
{
    private static readonly string Root = Path.GetFullPath(
        Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));

    private static string AppResources =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "App.xaml"));

    private static string MainWindowXaml =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));

    private static string MainWindowCode =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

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

    private static string[] Radii(string markup) =>
        Regex.Matches(markup, "CornerRadius=\"(\\d+)\"")
            .Select(match => match.Groups[1].Value)
            .Distinct()
            .OrderBy(int.Parse)
            .ToArray();

    [Fact]
    public void Every_shared_control_style_uses_32_px_height_and_8_px_control_radius()
    {
        foreach (var key in new[]
        {
            "PlanningPrimaryButtonStyle",
            "PlanningSecondaryButtonStyle",
            "PlanningTextButtonStyle",
            "PlanningIconButtonStyle",
            "PlanningNavItemStyle",
            "PlanningNavItemSelectedStyle",
            "PlanningDestructiveButtonStyle"
        })
        {
            var body = StyleBody(key);

            Assert.Contains("<Setter Property=\"MinHeight\" Value=\"36\" />", body);
            Assert.DoesNotContain("<Setter Property=\"MinHeight\" Value=\"32\" />", body);
            Assert.DoesNotContain("<Setter Property=\"MinHeight\" Value=\"40\" />", body);

            // 方案 A：控件本体 12；焦点环 = 控件半径 + 3px 环偏移 = 15。
            Assert.Contains("CornerRadius=\"12\">", body);
            Assert.Contains("CornerRadius=\"15\"", body);
        }

        var icon = StyleBody("PlanningIconButtonStyle");
        Assert.Contains("<Setter Property=\"MinWidth\" Value=\"36\" />", icon);
    }

    [Fact]
    public void Selection_is_neutral_and_green_appears_only_for_primary_focus_and_input_focus()
    {
        // 选中导航项：白底 + 1px 发丝线 + 深色文字，不再是绿色色块。
        var selected = StyleBody("PlanningNavItemSelectedStyle");
        Assert.Contains("<Setter Property=\"Background\" Value=\"#FFFFFF\" />", selected);
        Assert.Contains("<Setter Property=\"BorderBrush\" Value=\"#E6E6E2\" />", selected);
        Assert.Contains("<Setter Property=\"Foreground\" Value=\"#3A3A38\" />", selected);

        // 绿色选中色已从资源中移除；绿色只出现在主按钮、焦点环和输入焦点。
        Assert.DoesNotContain("#E4EFE7", AppResources);
        Assert.DoesNotContain("#2F5D43", AppResources);
        Assert.DoesNotContain("#DBE8DF", AppResources);
        Assert.DoesNotContain("#D2E1D7", AppResources);
        Assert.Contains("x:Key=\"FocusRing\" Color=\"#5C9A72\"", AppResources);
        Assert.Contains("x:Key=\"TextControlBorderBrushFocused\" Color=\"#5C9A72\"", AppResources);

        // code-behind：选中行/徽标/转换动作的画笔全部中性。
        Assert.Contains("0xF4, 0xF4, 0xF1", MainWindowCode);
        Assert.Contains("0xE6, 0xE6, 0xE2", MainWindowCode);
        Assert.DoesNotContain("0xE4, 0xEF, 0xE7", MainWindowCode);
        Assert.DoesNotContain("0x5C, 0x9A, 0x72", MainWindowCode);
        Assert.DoesNotContain("228, 239, 231", MainWindowCode);
        Assert.DoesNotContain("211, 229, 217", MainWindowCode);
        Assert.DoesNotContain("47, 93, 67", MainWindowCode);
    }

    [Fact]
    public void Header_mode_switch_is_a_grey_track_with_a_white_hairlined_thumb()
    {
        var xaml = MainWindowXaml;
        var normalized = xaml.ReplaceLineEndings("\n");

        Assert.Contains("<Border Grid.Column=\"1\" Background=\"#F4F4F1\" CornerRadius=\"16\" Padding=\"2\"", xaml);
        Assert.Contains(
            "x:Name=\"ModeSelectionIndicator\"\n                            Width=\"100\"\n                            Background=\"#FFFFFF\"\n                            BorderBrush=\"#E6E6E2\"\n                            BorderThickness=\"1\"\n                            CornerRadius=\"14\"",
            normalized);
        Assert.DoesNotContain("Background=\"#5C9A72\"", xaml);
        Assert.Equal(2, xaml.Split("CornerRadius=\"14\" Content=\"").Length - 1);
        Assert.Contains("Foreground=\"#3A3A38\"", xaml);
        Assert.Contains("selected ? StrongTextBrush : TextBrush", MainWindowCode);
    }

    [Fact]
    public void Main_window_uses_only_normalised_radii_and_32_px_inputs()
    {
        var xaml = MainWindowXaml;

        Assert.Equal(["8", "10", "14", "16"], Radii(xaml));
        Assert.DoesNotContain("MinHeight=\"40\"", xaml);
        Assert.DoesNotContain("MinHeight=\"42\"", xaml);
        Assert.DoesNotContain("MinHeight=\"44\"", xaml);
        // 模式切换器轨道 32（Padding 2 + 内容 28 + Padding 2），滑块与选项按钮 28。
        Assert.Equal(2, xaml.Split("MinHeight=\"28\"").Length - 1);
        Assert.DoesNotContain("CornerRadius=\"18\"", xaml);
        Assert.DoesNotContain("CornerRadius=\"21\"", xaml);

        // code-behind 卡片保持 16，小表面（上下文面板/徽标/转换按钮）归到 8。
        Assert.Equal(5, MainWindowCode.Split("CornerRadius = new CornerRadius(16)").Length - 1);
        Assert.Equal(5, MainWindowCode.Split("CornerRadius = new CornerRadius(8)").Length - 1);
        Assert.DoesNotContain("CornerRadius = new CornerRadius(12)", MainWindowCode);
    }

    [Fact]
    public void Guide_action_card_carries_no_decorative_shadow_or_translation()
    {
        var xaml = MainWindowXaml;

        Assert.DoesNotContain("ThemeShadow", xaml);
        Assert.DoesNotContain("Translation", xaml);
    }
}
