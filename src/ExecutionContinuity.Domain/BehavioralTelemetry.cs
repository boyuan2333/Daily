namespace ExecutionContinuity.Domain;

/// <summary>
/// 介入判断用的行为事件种类。独立于 <see cref="HistoryEventKind"/>；回顾时间线不读取这些事件。
/// <see cref="StepDeferred"/> 已预留，没有对应的用户动作时不得发射。
/// </summary>
public enum BehavioralEventKind
{
    GuideStepShown,
    UnfinishedStepEdited,
    StepDeferred
}

public sealed record BehavioralEvent(
    Guid Id,
    BehavioralEventKind Kind,
    Guid RouteId,
    Guid StepId,
    DateTimeOffset OccurredAt)
{
    public static BehavioralEvent Create(
        BehavioralEventKind kind,
        Guid routeId,
        Guid stepId,
        DateTimeOffset occurredAt) =>
        new(Guid.NewGuid(), kind, routeId, stepId, occurredAt);
}

/// <summary>
/// 由行为事件与历史事实派生的遥测纯函数。具体频率常量可注入，不在此写成产品决定。
/// </summary>
public static class BehavioralTelemetry
{
    public static int? MinutesSinceLastCompletion(
        IReadOnlyList<HistoryEvent> history,
        DateTimeOffset now)
    {
        var last = history
            .Where(item => item.Kind == HistoryEventKind.StepCompleted)
            .OrderByDescending(item => item.OccurredAt)
            .FirstOrDefault();
        if (last is null)
        {
            return null;
        }

        var minutes = (int)Math.Floor((now - last.OccurredAt).TotalMinutes);
        return minutes < 0 ? 0 : minutes;
    }

    public static int EditsSinceLastCompletionOnStep(
        IReadOnlyList<BehavioralEvent> events,
        IReadOnlyList<HistoryEvent> history,
        Guid stepId)
    {
        var lastCompletion = history
            .Where(item => item.Kind == HistoryEventKind.StepCompleted && item.StepId == stepId)
            .OrderByDescending(item => item.OccurredAt)
            .Select(item => (DateTimeOffset?)item.OccurredAt)
            .FirstOrDefault();

        // 若该步骤尚无完成记录，则统计「全局上次任意完成」之后的编辑；都没有则统计全部编辑。
        var since = lastCompletion
            ?? history
                .Where(item => item.Kind == HistoryEventKind.StepCompleted)
                .OrderByDescending(item => item.OccurredAt)
                .Select(item => (DateTimeOffset?)item.OccurredAt)
                .FirstOrDefault()
            ?? DateTimeOffset.MinValue;

        return events.Count(item =>
            item.Kind == BehavioralEventKind.UnfinishedStepEdited &&
            item.StepId == stepId &&
            item.OccurredAt > since);
    }

    public static int RecentCompletionCount(
        IReadOnlyList<HistoryEvent> history,
        DateTimeOffset now,
        TimeSpan window)
    {
        if (window < TimeSpan.Zero)
        {
            throw new ArgumentOutOfRangeException(nameof(window));
        }

        var from = now - window;
        return history.Count(item =>
            item.Kind == HistoryEventKind.StepCompleted &&
            item.OccurredAt >= from &&
            item.OccurredAt <= now);
    }
}
