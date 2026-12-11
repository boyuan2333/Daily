using ExecutionContinuity.Domain;
using Xunit;

namespace ExecutionContinuity.Domain.Tests;

public sealed class InterventionRoutingTests
{
    private static readonly InterventionThresholds Limits = new(
        StallMinutes: 30,
        StallEditCount: 3,
        StallPauseCount: 2,
        ClosureMinutes: 5,
        ColdStartActionMaxLength: 20);

    private static readonly DateTimeOffset Now =
        new(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Stable_progress_is_silent()
    {
        var window = InterventionRouter.Decide(
            Base(started: true) with
            {
                MinutesSinceLastCompletion = 10,
                EditsSinceLastCompletionOnCurrentStep = 0,
                PauseCountOnCurrentStep = 0
            },
            Limits);

        Assert.Equal(InterventionWindow.Silent, window);
    }

    [Fact]
    public void Cold_start_when_unstarted_and_empty_standard()
    {
        var window = InterventionRouter.Decide(
            Base(started: false) with
            {
                CompletionStandard = "",
                ActionText = "short",
                MinutesSinceLastCompletion = null
            },
            Limits);

        Assert.Equal(InterventionWindow.ColdStart, window);
    }

    [Fact]
    public void Stall_when_pause_threshold_reached()
    {
        var window = InterventionRouter.Decide(
            Base(started: true) with
            {
                MinutesSinceLastCompletion = 5,
                PauseCountOnCurrentStep = 2,
                EditsSinceLastCompletionOnCurrentStep = 0
            },
            Limits);

        Assert.Equal(InterventionWindow.Stall, window);
    }

    [Fact]
    public void Closure_targets_just_completed_step_not_new_current()
    {
        var completedId = Guid.NewGuid();
        var currentId = Guid.NewGuid();
        var window = InterventionRouter.Decide(
            Base(started: false) with
            {
                JustCompletedAt = Now.AddMinutes(-1),
                JustCompletedStepId = completedId,
                CurrentStepId = currentId,
                MinutesSinceLastCompletion = 1
            },
            Limits);

        Assert.Equal(InterventionWindow.Closure, window);
    }

    [Fact]
    public void Missing_data_without_signals_is_silent_when_started()
    {
        var window = InterventionRouter.Decide(
            Base(started: true) with
            {
                MinutesSinceLastCompletion = null,
                EditsSinceLastCompletionOnCurrentStep = 0,
                PauseCountOnCurrentStep = 0
            },
            Limits);

        Assert.Equal(InterventionWindow.Silent, window);
    }

    [Fact]
    public void Alternate_thresholds_still_route()
    {
        var tight = Limits with { StallMinutes = 5 };
        var window = InterventionRouter.Decide(
            Base(started: true) with
            {
                MinutesSinceLastCompletion = 6,
                EditsSinceLastCompletionOnCurrentStep = 0,
                PauseCountOnCurrentStep = 0
            },
            tight);

        Assert.Equal(InterventionWindow.Stall, window);
    }

    private static InterventionRoutingInput Base(bool started) =>
        new(
            HasActiveRoute: true,
            StepHasStarted: started,
            ActionText: "Do the thing",
            CompletionStandard: "Done",
            MinutesSinceLastCompletion: 0,
            EditsSinceLastCompletionOnCurrentStep: 0,
            PauseCountOnCurrentStep: 0,
            JustCompletedAt: null,
            JustCompletedStepId: null,
            CurrentStepId: Guid.NewGuid(),
            Now: Now);
}
