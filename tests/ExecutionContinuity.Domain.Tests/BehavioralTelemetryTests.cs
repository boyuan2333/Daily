using ExecutionContinuity.Domain;
using Xunit;

namespace ExecutionContinuity.Domain.Tests;

public sealed class BehavioralTelemetryTests
{
    [Fact]
    public void Recording_guide_step_shown_does_not_change_execution_state()
    {
        var step = Step.Create("Open the editor", "Editor visible", "Do not publish");
        var route = Route.Create("Write notes", step);
        var at = new DateTimeOffset(2026, 12, 11, 10, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);

        var next = StateTransitions.RecordGuideStepShown(state, route.Id, step.Id, at.AddMinutes(1));

        Assert.Equal(state.Execution, next.Execution);
        Assert.Equal(state.Routes, next.Routes);
        Assert.Equal(state.Snapshots, next.Snapshots);
        Assert.Equal(state.Captures, next.Captures);
        Assert.Equal(state.History, next.History);
        var recorded = Assert.Single(next.BehavioralEvents);
        Assert.Equal(BehavioralEventKind.GuideStepShown, recorded.Kind);
        Assert.Equal(step.Id, recorded.StepId);
    }

    [Fact]
    public void Recording_unfinished_edit_does_not_change_execution_or_history_kinds()
    {
        var step = Step.Create("Draft paragraph", "One paragraph", "Do not ship");
        var route = Route.Create("Essay", step);
        var at = new DateTimeOffset(2026, 12, 11, 11, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);

        var next = StateTransitions.RecordUnfinishedStepEdited(state, route.Id, step.Id, at.AddMinutes(2));

        Assert.Equal(state.Execution.ActiveRouteId, next.Execution.ActiveRouteId);
        Assert.Equal(state.Execution.CurrentStepId, next.Execution.CurrentStepId);
        Assert.Equal(5, Enum.GetValues<HistoryEventKind>().Length);
        Assert.DoesNotContain(
            next.BehavioralEvents,
            item => item.Kind == BehavioralEventKind.StepDeferred);
    }

    [Fact]
    public void Pure_functions_compute_minutes_edits_and_recent_completions()
    {
        var stepId = Guid.NewGuid();
        var routeId = Guid.NewGuid();
        var completedAt = new DateTimeOffset(2026, 12, 11, 9, 0, 0, TimeSpan.Zero);
        var now = completedAt.AddMinutes(30);
        var history = new[]
        {
            HistoryEvent.Create(HistoryEventKind.StepCompleted, routeId, stepId, "Done", completedAt),
            HistoryEvent.Create(
                HistoryEventKind.StepCompleted,
                routeId,
                Guid.NewGuid(),
                "Earlier",
                completedAt.AddMinutes(-10))
        };
        var events = new[]
        {
            BehavioralEvent.Create(
                BehavioralEventKind.UnfinishedStepEdited,
                routeId,
                stepId,
                completedAt.AddMinutes(5)),
            BehavioralEvent.Create(
                BehavioralEventKind.UnfinishedStepEdited,
                routeId,
                stepId,
                completedAt.AddMinutes(12))
        };

        Assert.Equal(30, BehavioralTelemetry.MinutesSinceLastCompletion(history, now));
        Assert.Equal(2, BehavioralTelemetry.EditsSinceLastCompletionOnStep(events, history, stepId));
        Assert.Equal(
            2,
            BehavioralTelemetry.RecentCompletionCount(history, now, TimeSpan.FromHours(1)));
        Assert.Null(BehavioralTelemetry.MinutesSinceLastCompletion(Array.Empty<HistoryEvent>(), now));
    }
}
