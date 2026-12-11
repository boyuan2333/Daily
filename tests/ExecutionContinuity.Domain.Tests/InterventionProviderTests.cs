using ExecutionContinuity.Domain;
using Xunit;

namespace ExecutionContinuity.Domain.Tests;

public sealed class InterventionProviderTests
{
    private sealed class CountingProvider : IInterventionProvider
    {
        public int Calls { get; private set; }

        public InterventionResponse Suggest(InterventionRequest request)
        {
            Calls++;
            return new InterventionResponse(
                InterventionActionKind.MicroSplit,
                MicroSplit: new MicroSplitPayload(
                [
                    new MicroSplitCandidate("Start", "Started", "", true)
                ]));
        }
    }

    private sealed class ThrowingProvider : IInterventionProvider
    {
        public InterventionResponse Suggest(InterventionRequest request) =>
            throw new InvalidOperationException("provider failed");
    }

    [Fact]
    public void Disabled_ai_never_calls_provider()
    {
        var provider = new CountingProvider();
        var response = InterventionDispatch.Suggest(
            aiEnabled: false,
            InterventionWindow.ColdStart,
            SampleRequest(InterventionWindow.ColdStart),
            provider);

        Assert.Equal(0, provider.Calls);
        Assert.Equal(InterventionActionKind.Silent, response.Action);
    }

    [Fact]
    public void Silent_window_never_calls_provider()
    {
        var provider = new CountingProvider();
        var response = InterventionDispatch.Suggest(
            aiEnabled: true,
            InterventionWindow.Silent,
            SampleRequest(InterventionWindow.Silent),
            provider);

        Assert.Equal(0, provider.Calls);
        Assert.Equal(InterventionActionKind.Silent, response.Action);
    }

    [Fact]
    public void Enabled_matching_window_calls_provider_once()
    {
        var provider = new CountingProvider();
        var response = InterventionDispatch.Suggest(
            aiEnabled: true,
            InterventionWindow.ColdStart,
            SampleRequest(InterventionWindow.ColdStart),
            provider);

        Assert.Equal(1, provider.Calls);
        Assert.Equal(InterventionActionKind.MicroSplit, response.Action);
    }

    [Fact]
    public void Provider_exception_becomes_silent()
    {
        var response = InterventionDispatch.Suggest(
            aiEnabled: true,
            InterventionWindow.ColdStart,
            SampleRequest(InterventionWindow.ColdStart),
            new ThrowingProvider());

        Assert.Equal(InterventionActionKind.Silent, response.Action);
    }

    [Fact]
    public void No_op_provider_returns_silent()
    {
        Assert.Equal(
            InterventionActionKind.Silent,
            new NoOpInterventionProvider().Suggest(SampleRequest(InterventionWindow.Stall)).Action);
    }

    private static InterventionRequest SampleRequest(InterventionWindow window) =>
        new(
            1,
            window,
            new InterventionTelemetry(null, 0, 0, 0),
            new InterventionTaskContext(
                "Route",
                1,
                1,
                "Action",
                "",
                "",
                null));
}
