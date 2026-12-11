using ExecutionContinuity.Domain;
using Xunit;

namespace ExecutionContinuity.Domain.Tests;

public sealed class PendingSuggestionTests
{
    [Fact]
    public void Create_and_strike_leave_execution_unchanged()
    {
        var step = Step.Create("Write intro", "Intro exists", "No publish");
        var route = Route.Create("Article", step);
        var at = new DateTimeOffset(2026, 12, 11, 13, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);

        var withSuggestion = StateTransitions.CreatePendingSuggestion(
            state,
            route.Id,
            step.Id,
            PendingSuggestionKind.MicroSplit,
            """{"candidates":[]}""",
            at);
        var struck = StateTransitions.StrikePendingSuggestion(
            withSuggestion,
            withSuggestion.PendingSuggestions[0].Id);

        Assert.Equal(state.Execution, withSuggestion.Execution);
        Assert.Equal(state.Execution, struck.Execution);
        Assert.Equal(PendingSuggestionStatus.Struck, struck.PendingSuggestions[0].Status);
        Assert.Equal(state.Captures, struck.Captures);
    }

    [Fact]
    public void Adopt_inserts_unfinished_steps_without_changing_execution_state()
    {
        var current = Step.Create("Current action", "Done", "Boundary");
        var later = Step.Create("Later", "Done", "Boundary");
        var route = Route.Create("Route", current, later);
        var at = new DateTimeOffset(2026, 12, 11, 14, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);
        var withSuggestion = StateTransitions.CreatePendingSuggestion(
            state,
            route.Id,
            current.Id,
            PendingSuggestionKind.MicroSplit,
            "{}",
            at);
        var inserted = Step.Create("Five-minute start", "Listed", "No deep work");

        var adopted = StateTransitions.AdoptMicroSplitSuggestion(
            withSuggestion,
            withSuggestion.PendingSuggestions[0].Id,
            [inserted]);

        Assert.Equal(state.Execution.ActiveRouteId, adopted.Execution.ActiveRouteId);
        Assert.Equal(current.Id, adopted.Execution.CurrentStepId);
        Assert.Contains(adopted.Route(route.Id).Steps, step => step.Id == inserted.Id && !step.IsCompleted);
        Assert.Equal(PendingSuggestionStatus.Adopted, adopted.PendingSuggestions[0].Status);
    }

    [Fact]
    public void Adopt_that_would_drop_current_step_is_rejected()
    {
        var current = Step.Create("Keep me", "Done", "Boundary");
        var route = Route.Create("Route", current);
        var at = new DateTimeOffset(2026, 12, 11, 15, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);
        var withSuggestion = StateTransitions.CreatePendingSuggestion(
            state,
            route.Id,
            current.Id,
            PendingSuggestionKind.MicroSplit,
            "{}",
            at);

        Assert.Throws<InvalidOperationException>(() =>
            StateTransitions.UpdateRoute(
                withSuggestion,
                route.Id,
                route.Title,
                [Step.Create("Replacement only", "Done", "Boundary")]));
    }
}
