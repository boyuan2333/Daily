using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// UI-015「A 类 真重复」去重契约：
/// 1. 路线/任务流分段切换器合并为一组（Routes 与 Task flows 共享 RoutesSectionRoot 里的 RoutesViewSwitcher），
///    任务流页眉里的 RoutesListSwitcherButton / TaskFlowsListSwitcherButton 删除。
/// 2. 路线行内的「存为任务流」移入路线详情管理区（编辑/归档旁边）。
/// 3. 无活动路线空态里的「捕捉」按钮删除，底部栏 CaptureFooterButton 是唯一可见的捕捉入口。
/// </summary>
public sealed class Ui015DedupContractTests
{
    private static readonly string Root = Path.GetFullPath(
        Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));

    private static string MainWindowXaml =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));

    private static string MainWindowCode =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

    [Fact]
    public void One_shared_routes_taskflows_switcher_remains_and_the_taskflows_page_copy_is_gone()
    {
        var xaml = MainWindowXaml;
        var code = MainWindowCode;

        // 幸存者：Routes 与 Task flows 共享的 RoutesSectionRoot 内唯一切换器。
        Assert.Contains("x:Name=\"RoutesSectionRoot\"", xaml);
        Assert.Contains("x:Name=\"RoutesViewSwitcher\"", xaml);
        Assert.Contains("x:Name=\"RoutesListViewButton\"", xaml);
        Assert.Contains("x:Name=\"TaskFlowsListViewButton\"", xaml);

        // 被删除的任务流页眉切换器及其唯一按钮名，XAML 与代码中都不再存在。
        Assert.DoesNotContain("RoutesListSwitcherButton", xaml);
        Assert.DoesNotContain("TaskFlowsListSwitcherButton", xaml);
        Assert.DoesNotContain("RoutesListSwitcherButton", code);
        Assert.DoesNotContain("TaskFlowsListSwitcherButton", code);

        // 两个视图处理器只剩一组引用（原先两组）。
        Assert.Equal(1, xaml.Split("Click=\"RoutesViewButton_Click\"").Length - 1);
        Assert.Equal(1, xaml.Split("Click=\"TaskFlowsViewButton_Click\"").Length - 1);

        // 幸存切换器仍反映选中态并触发同一对处理器。
        Assert.Contains("SetSegmentedSelected(RoutesListViewButton,", code);
        Assert.Contains("SetSegmentedSelected(TaskFlowsListViewButton,", code);
        Assert.Contains("SetNavContent(RoutesListViewButton,", code);
        Assert.Contains("SetNavContent(TaskFlowsListViewButton,", code);
    }

    [Fact]
    public void Save_as_task_flow_left_the_route_rows_and_lives_in_the_detail_panel()
    {
        var code = MainWindowCode;

        // 行内管理动作的构建路径已移除：行渲染不再添加任务流按钮，RowAction 助手也已删除。
        Assert.DoesNotContain("RowAction(T(\"存为任务流\"", code);
        Assert.DoesNotContain("private static Button RowAction(", code);

        // 详情面板管理区（编辑/归档旁边）提供同义按钮，带同一前置条件与同一处理器。
        Assert.Contains("Content = T(\"存为任务流\", \"Save as task flow\")", code);
        Assert.Contains("route.Lifecycle != RouteLifecycle.Archived && route.Steps.Count > 0", code);
        Assert.Contains("saveAsTaskFlow.Click += SaveTaskFlowFromRouteButton_Click;", code);
        Assert.Contains("management.Children.Add(saveAsTaskFlow);", code);
        Assert.Contains("Style = SharedStyle(\"PlanningSecondaryButtonStyle\")", code);

        // 处理器本身保持不变（读 Tag 取路线 id）。
        Assert.Contains("private async void SaveTaskFlowFromRouteButton_Click(", code);
        Assert.Contains("_session.CreateTaskFlowFromRouteAsync(routeId, title)", code);
    }

    [Fact]
    public void NoActivePanel_has_no_capture_entry_and_the_footer_entry_is_the_only_one()
    {
        var xaml = MainWindowXaml;
        var code = MainWindowCode;

        // 无活动路线空态只保留「规划」；其范围内不再有捕捉按钮。
        var start = xaml.IndexOf("x:Name=\"NoActivePanel\"", StringComparison.Ordinal);
        Assert.True(start >= 0, "NoActivePanel should exist in MainWindow.xaml");
        var end = xaml.IndexOf("x:Name=\"PlanningPanel\"", start, StringComparison.Ordinal);
        Assert.True(end > start, "PlanningPanel should follow NoActivePanel");
        var noActivePanel = xaml[start..end];
        Assert.Contains("Click=\"PlanningButton_Click\"", noActivePanel);
        Assert.DoesNotContain("OpenCaptureButton_Click", noActivePanel);
        Assert.DoesNotContain("Content=\"捕捉\"", noActivePanel);
        Assert.DoesNotContain("Text=\"捕捉\"", noActivePanel);

        // 底部栏捕捉入口保持不变，且是全窗口唯一的可见捕捉入口（不在引导活动面板内）。
        Assert.Contains("x:Name=\"CaptureFooterButton\"", xaml);
        Assert.Contains("x:Name=\"CaptureFooterText\"", xaml);
        Assert.Equal(1, xaml.Split("Click=\"OpenCaptureButton_Click\"").Length - 1);
        Assert.Contains("OpenCaptureButton_Click", code);

        // 捕捉抽屉与输入保持不变。
        Assert.Contains("x:Name=\"CaptureOverlay\"", xaml);
        Assert.Contains("x:Name=\"CaptureInput\"", xaml);
        Assert.Contains("x:Name=\"CapturePromiseText\"", xaml);
    }
}
