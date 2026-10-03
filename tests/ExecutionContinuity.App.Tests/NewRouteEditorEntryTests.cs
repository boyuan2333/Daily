using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// UI-009：Routes 页提供显式「新建路线」主入口，打开独立的全宽 RouteEditor 沉浸页；
/// 行内「归档」移除（归档只在只读详情动作行）；详情动作行「设为当前路线」降为次要样式，
/// 使每页恰好保留一个主操作（docs/MANUAL_ACCEPTANCE.md:54）。
/// </summary>
public sealed class NewRouteEditorEntryTests
{
    [Fact]
    public void Routes_page_wires_the_immersive_create_editor_entry()
    {
        var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));
        var xaml = File.ReadAllText(Path.Combine(root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));
        var code = File.ReadAllText(Path.Combine(root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

        // 「新建路线」主入口（主样式按钮）与点击处理器。
        Assert.Contains("x:Name=\"NewRouteButton\"", xaml);
        Assert.Contains("NewRouteButton_Click", code);

        // 入口驱动现有的状态模型：打开独立 RouteEditor 沉浸页，保存/取消走 FinishRouteEditor。
        Assert.Contains("OpenRouteForCreate()", code);
        Assert.Contains("FinishRouteEditor(", code);

        // 沉浸页头部提供「← 返回路线库」。
        Assert.Contains("返回路线库", code);
        Assert.Contains("x:Name=\"RouteBackButtonText\"", xaml);
    }

    [Fact]
    public void Archive_leaves_the_list_row_and_make_current_downgrades_to_secondary()
    {
        var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));
        var code = File.ReadAllText(Path.Combine(root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs")).ReplaceLineEndings("\n");

        // 行内「归档」已移除（归档动作只出现在只读详情动作行，docs/UX_DESIGN.md §4）。
        Assert.DoesNotContain("RowAction(T(\"归档\"", code);

        // 详情动作行「设为当前路线」使用次要（描边）样式而非主（绿色填充）样式。
        var secondaryActivate = string.Join(
            "\n",
            "                Content = T(\"设为当前路线\", \"Make current route\"),",
            "                Tag = route.Id.ToString(),",
            "                HorizontalAlignment = HorizontalAlignment.Left,",
            "                Style = SharedStyle(\"PlanningSecondaryButtonStyle\")");
        Assert.Contains(secondaryActivate, code);
        Assert.DoesNotContain(secondaryActivate.Replace("Secondary", "Primary"), code);
    }
}
