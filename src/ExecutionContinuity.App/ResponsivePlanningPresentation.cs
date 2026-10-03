namespace ExecutionContinuity.App;

public enum PlanningDetail
{
    None,
    Route,
    Inbox,

    /// <summary>
    /// 独立的规划沉浸页（已确认决定：新建路线不在右栏就地展开）。
    /// </summary>
    RouteEditor
}

/// <summary>
/// 路线详情的呈现模式。AC-24 第 2 条款：详情默认只读，只有显式「编辑」才允许修改。
/// </summary>
public enum RouteDetailMode
{
    ReadOnly,
    Editing
}

public sealed record PlanningListContext(
    string GroupingKey = "status",
    Guid? SelectedItemId = null,
    double ScrollOffset = 0);

public sealed record ResponsivePlanningPresentation(
    bool IsCompact,
    PlanningDestination Destination,
    PlanningDetail Detail,
    PlanningListContext Routes,
    PlanningListContext Inbox,
    RouteDetailMode RouteMode = RouteDetailMode.ReadOnly)
{
    public static ResponsivePlanningPresentation Create(double width) =>
        new(
            IsCompactWidth(width),
            PlanningDestination.Routes,
            PlanningDetail.None,
            new PlanningListContext(),
            new PlanningListContext());

    public static bool IsCompactWidth(double width) => width > 0 && width < 860;

    public ResponsivePlanningPresentation WithWidth(double width) =>
        this with { IsCompact = IsCompactWidth(width) };

    public ResponsivePlanningPresentation OpenDetail(
        PlanningDestination destination,
        Guid itemId,
        double listScrollOffset)
    {
        if (destination is not (PlanningDestination.Routes or PlanningDestination.Inbox))
        {
            throw new ArgumentOutOfRangeException(nameof(destination), "Only Routes and Inbox have compact detail views.");
        }

        var detail = destination == PlanningDestination.Routes
            ? PlanningDetail.Route
            : PlanningDetail.Inbox;
        var context = new PlanningListContext(
            destination == PlanningDestination.Routes ? Routes.GroupingKey : Inbox.GroupingKey,
            itemId,
            listScrollOffset);

        return this with
        {
            Destination = destination,
            Detail = detail,
            // AC-24 第 2 条款：详情一经打开即为只读；进入编辑必须显式调用 BeginRouteEdit。
            RouteMode = RouteDetailMode.ReadOnly,
            Routes = destination == PlanningDestination.Routes ? context : Routes,
            Inbox = destination == PlanningDestination.Inbox ? context : Inbox
        };
    }

    /// <summary>AC-24 第 2 条款：只有显式「编辑」才从只读切到可编辑。</summary>
    public ResponsivePlanningPresentation BeginRouteEdit()
    {
        EnsureRouteDetail();
        return this with { RouteMode = RouteDetailMode.Editing };
    }

    /// <summary>AC-24 第 3 条款：保存或取消编辑后回到只读呈现。</summary>
    public ResponsivePlanningPresentation EndRouteEdit()
    {
        EnsureRouteDetail();
        return this with { RouteMode = RouteDetailMode.ReadOnly };
    }

    /// <summary>
    /// 显式「新建路线」入口：进入独立的规划沉浸页（不在右栏就地展开），
    /// 且不预选任何既有路线（创建仍为 Draft、不激活）。
    /// </summary>
    public ResponsivePlanningPresentation OpenRouteForCreate() =>
        this with
        {
            Destination = PlanningDestination.Routes,
            Detail = PlanningDetail.RouteEditor,
            RouteMode = RouteDetailMode.Editing,
            Routes = Routes with { SelectedItemId = null }
        };

    /// <summary>
    /// 结束规划沉浸页：保存成功则以只读详情呈现该条路线；取消则回到列表。均为只读、不激活。
    /// </summary>
    public ResponsivePlanningPresentation FinishRouteEditor(Guid? savedRouteId) =>
        this with
        {
            Detail = savedRouteId is null ? PlanningDetail.None : PlanningDetail.Route,
            RouteMode = RouteDetailMode.ReadOnly,
            Routes = Routes with { SelectedItemId = savedRouteId }
        };

    /// <summary>离开详情：回到列表，并清掉编辑态。</summary>
    public ResponsivePlanningPresentation ReturnToList() =>
        this with { Detail = PlanningDetail.None, RouteMode = RouteDetailMode.ReadOnly };

    private void EnsureRouteDetail()
    {
        if (Detail != PlanningDetail.Route)
        {
            throw new InvalidOperationException("Route editing requires an open route detail.");
        }
    }
}
