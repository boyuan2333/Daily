namespace ExecutionContinuity.Domain;

public sealed record InterventionRequest(
    int SchemaVersion,
    InterventionWindow Window,
    InterventionTelemetry Telemetry,
    InterventionTaskContext TaskContext);

public sealed record InterventionTelemetry(
    int? MinutesSinceLastCompletion,
    int PauseOrDeferCountOnCurrentStep,
    int EditsSinceLastCompletionOnCurrentStep,
    int RecentCompletionCount);

public sealed record InterventionTaskContext(
    string RouteTitle,
    int StepIndex,
    int StepCount,
    string ActionText,
    string CompletionStandard,
    string DoNotDo,
    string? FallbackAction,
    string? JustCompletedActionText = null,
    string? CaptureRawText = null);

/// <summary>
/// 提供者缝：只接收已最小化的请求，不接收整个 <see cref="AppState"/>。
/// </summary>
public interface IInterventionProvider
{
    InterventionResponse Suggest(InterventionRequest request);
}

public sealed class NoOpInterventionProvider : IInterventionProvider
{
    public InterventionResponse Suggest(InterventionRequest request) => InterventionResponse.Silent;
}

/// <summary>
/// 在调用提供者之前应用启用开关与窗口门闩；失败降为 SILENT，不改执行状态。
/// </summary>
public static class InterventionDispatch
{
    public static InterventionResponse Suggest(
        bool aiEnabled,
        InterventionWindow window,
        InterventionRequest request,
        IInterventionProvider provider)
    {
        if (!aiEnabled || window == InterventionWindow.Silent || provider is null)
        {
            return InterventionResponse.Silent;
        }

        if (request.Window != window)
        {
            return InterventionResponse.Silent;
        }

        InterventionResponse raw;
        try
        {
            raw = provider.Suggest(request);
        }
        catch
        {
            return InterventionResponse.Silent;
        }

        return InterventionResponseValidator.Validate(window, raw);
    }
}
