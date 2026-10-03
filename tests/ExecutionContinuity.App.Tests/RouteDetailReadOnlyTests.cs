using ExecutionContinuity.App;
using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// ACCEPTANCE.md AC-24 第 1/2/3 条款：Routes 详情默认只读；只有显式「编辑」才允许修改；
/// 保存或返回后回到只读。这是 UI-009 的第一片——先把状态模型钉死，再接 UI。
/// </summary>
public sealed class RouteDetailReadOnlyTests
{
    [Fact]
    public void Route_detail_opens_read_only()
    {
        var state = ResponsivePlanningPresentation.Create(960)
            .OpenDetail(PlanningDestination.Routes, Guid.NewGuid(), 0);

        Assert.Equal(PlanningDetail.Route, state.Detail);
        Assert.Equal(RouteDetailMode.ReadOnly, state.RouteMode);
    }

    [Fact]
    public void Explicit_edit_switches_to_editing_and_ending_edit_returns_to_read_only()
    {
        var routeId = Guid.NewGuid();
        var readOnly = ResponsivePlanningPresentation.Create(960)
            .OpenDetail(PlanningDestination.Routes, routeId, 0);

        var editing = readOnly.BeginRouteEdit();

        Assert.Equal(RouteDetailMode.Editing, editing.RouteMode);
        Assert.Equal(routeId, editing.Routes.SelectedItemId);

        var back = editing.EndRouteEdit();

        Assert.Equal(RouteDetailMode.ReadOnly, back.RouteMode);
        Assert.Equal(routeId, back.Routes.SelectedItemId);
    }

    [Fact]
    public void Editing_cannot_be_entered_without_an_open_route_detail()
    {
        var noDetail = ResponsivePlanningPresentation.Create(960);

        Assert.Throws<InvalidOperationException>(() => noDetail.BeginRouteEdit());
    }

    [Fact]
    public void Creating_a_route_opens_the_separate_route_editor_with_no_selected_route()
    {
        // 已确认决定：新建入口是独立的规划沉浸页，不在右栏就地展开。
        var state = ResponsivePlanningPresentation.Create(960).OpenRouteForCreate();

        Assert.Equal(PlanningDetail.RouteEditor, state.Detail);
        Assert.Equal(RouteDetailMode.Editing, state.RouteMode);
        Assert.Null(state.Routes.SelectedItemId);
    }

    [Fact]
    public void Ending_the_create_editor_returns_to_the_detail_of_the_saved_route()
    {
        var savedId = Guid.NewGuid();
        var state = ResponsivePlanningPresentation.Create(960)
            .OpenRouteForCreate()
            .FinishRouteEditor(savedId);

        Assert.Equal(PlanningDetail.Route, state.Detail);
        Assert.Equal(RouteDetailMode.ReadOnly, state.RouteMode);
        Assert.Equal(savedId, state.Routes.SelectedItemId);
    }

    [Fact]
    public void Cancelling_the_create_editor_returns_to_the_list_with_nothing_selected()
    {
        var state = ResponsivePlanningPresentation.Create(960)
            .OpenRouteForCreate()
            .FinishRouteEditor(null);

        Assert.Equal(PlanningDetail.None, state.Detail);
        Assert.Equal(RouteDetailMode.ReadOnly, state.RouteMode);
        Assert.Null(state.Routes.SelectedItemId);
    }

    [Fact]
    public void Returning_to_the_list_clears_the_edit_mode_and_keeps_the_list_context()
    {
        var state = ResponsivePlanningPresentation.Create(960)
            .OpenDetail(PlanningDestination.Routes, Guid.NewGuid(), 184)
            .BeginRouteEdit()
            .ReturnToList();

        Assert.Equal(PlanningDetail.None, state.Detail);
        Assert.Equal(RouteDetailMode.ReadOnly, state.RouteMode);
        Assert.Equal(184, state.Routes.ScrollOffset);
    }

    [Fact]
    public void Inbox_detail_carries_no_route_edit_mode()
    {
        var state = ResponsivePlanningPresentation.Create(960)
            .OpenDetail(PlanningDestination.Inbox, Guid.NewGuid(), 0);

        Assert.Equal(PlanningDetail.Inbox, state.Detail);
        Assert.Equal(RouteDetailMode.ReadOnly, state.RouteMode);
    }
}
