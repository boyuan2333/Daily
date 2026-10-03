using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// ACCEPTANCE.md AC-24 第 1/2/3 条款的 UI 合约：右栏默认呈现只读路线详情，
/// 只有显式「编辑」才换到编辑表单；行内「设为当前」动作移入详情动作行。
/// </summary>
public sealed class RouteDetailReadOnlyUiContractTests
{
    [Fact]
    public void Routes_detail_surface_is_read_only_by_default_and_editing_is_an_explicit_swap()
    {
        var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));
        var xaml = File.ReadAllText(Path.Combine(root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));
        var code = File.ReadAllText(Path.Combine(root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

        // 只读详情面板与填充它的渲染器。
        Assert.Contains("x:Name=\"RouteDetailScrollViewer\"", xaml);
        Assert.Contains("x:Name=\"RouteDetailPanel\"", xaml);
        Assert.Contains("RenderRouteDetail", code);
        Assert.Contains("RouteDetailScrollViewer.Visibility = ToVisibility(", code);

        // 显式「编辑」与「取消/保存」通过状态模型驱动。
        Assert.Contains("BeginRouteEdit()", code);
        Assert.Contains("EndRouteEdit()", code);
        Assert.Contains("CancelRouteEditButton", xaml);
        Assert.Contains("CancelRouteEditButton_Click", code);

        // 激活动作已从列表行移入详情动作行。
        Assert.Contains("设为当前路线", code);
        Assert.DoesNotContain("RowAction(T(\"设为当前\"", code);
    }
}
