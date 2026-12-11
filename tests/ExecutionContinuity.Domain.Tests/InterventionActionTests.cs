using ExecutionContinuity.Domain;
using Xunit;

namespace ExecutionContinuity.Domain.Tests;

public sealed class InterventionActionTests
{
    [Fact]
    public void Valid_micro_split_on_cold_start_is_kept()
    {
        var candidate = new InterventionResponse(
            InterventionActionKind.MicroSplit,
            MicroSplit: new MicroSplitPayload(
            [
                new MicroSplitCandidate("List three files", "Three paths written", "No coding", true),
                new MicroSplitCandidate("Note intent", "One sentence each", "No commit", false)
            ]));

        var validated = InterventionResponseValidator.Validate(InterventionWindow.ColdStart, candidate);

        Assert.Equal(InterventionActionKind.MicroSplit, validated.Action);
        Assert.NotNull(validated.MicroSplit);
        Assert.Equal(2, validated.MicroSplit.Candidates.Count);
    }

    [Fact]
    public void Valid_unblock_on_stall_is_kept()
    {
        var candidate = new InterventionResponse(
            InterventionActionKind.Unblock,
            Unblock: new UnblockPayload(UnblockScaffoldKind.Draft, "Outline", "Title:\n- "));

        var validated = InterventionResponseValidator.Validate(InterventionWindow.Stall, candidate);

        Assert.Equal(InterventionActionKind.Unblock, validated.Action);
    }

    [Fact]
    public void Valid_reinforce_on_closure_is_kept()
    {
        var candidate = new InterventionResponse(
            InterventionActionKind.Reinforce,
            Reinforce: new ReinforcePayload("Submitted the PR description", "第 2 / 5 步"));

        var validated = InterventionResponseValidator.Validate(InterventionWindow.Closure, candidate);

        Assert.Equal(InterventionActionKind.Reinforce, validated.Action);
    }

    [Fact]
    public void Wrong_window_or_shape_becomes_silent()
    {
        var four = new InterventionResponse(
            InterventionActionKind.MicroSplit,
            MicroSplit: new MicroSplitPayload(
            [
                new MicroSplitCandidate("a", "b", "", true),
                new MicroSplitCandidate("c", "d", "", false),
                new MicroSplitCandidate("e", "f", "", false),
                new MicroSplitCandidate("g", "h", "", false)
            ]));

        Assert.Equal(
            InterventionActionKind.Silent,
            InterventionResponseValidator.Validate(InterventionWindow.ColdStart, four).Action);

        var unblockOnCold = new InterventionResponse(
            InterventionActionKind.Unblock,
            Unblock: new UnblockPayload(UnblockScaffoldKind.Draft, "t", "body"));
        Assert.Equal(
            InterventionActionKind.Silent,
            InterventionResponseValidator.Validate(InterventionWindow.ColdStart, unblockOnCold).Action);

        var silentWindow = new InterventionResponse(
            InterventionActionKind.MicroSplit,
            MicroSplit: new MicroSplitPayload(
            [
                new MicroSplitCandidate("a", "b", "", true)
            ]));
        Assert.Equal(
            InterventionActionKind.Silent,
            InterventionResponseValidator.Validate(InterventionWindow.Silent, silentWindow).Action);
    }

    [Fact]
    public void Validator_does_not_require_app_state()
    {
        var result = InterventionResponseValidator.Validate(
            InterventionWindow.Silent,
            InterventionResponse.Silent);
        Assert.Equal(InterventionActionKind.Silent, result.Action);
    }
}
