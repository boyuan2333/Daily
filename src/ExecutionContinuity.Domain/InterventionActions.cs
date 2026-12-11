namespace ExecutionContinuity.Domain;

public enum InterventionActionKind
{
    Silent,
    MicroSplit,
    Unblock,
    Reinforce
}

public enum UnblockScaffoldKind
{
    Draft,
    Template,
    Reference
}

public sealed record MicroSplitCandidate(
    string ActionText,
    string CompletionStandard,
    string DoNotDo,
    bool IsFiveMinuteStarter);

public sealed record MicroSplitPayload(IReadOnlyList<MicroSplitCandidate> Candidates);

public sealed record UnblockPayload(
    UnblockScaffoldKind ScaffoldKind,
    string Title,
    string Body);

public sealed record ReinforcePayload(
    string CompletedActionSummary,
    string ProgressDelta);

public sealed record InterventionResponse(
    InterventionActionKind Action,
    MicroSplitPayload? MicroSplit = null,
    UnblockPayload? Unblock = null,
    ReinforcePayload? Reinforce = null)
{
    public static InterventionResponse Silent { get; } = new(InterventionActionKind.Silent);
}

public static class InterventionResponseValidator
{
    public static InterventionResponse Validate(
        InterventionWindow window,
        InterventionResponse candidate)
    {
        if (candidate is null)
        {
            return InterventionResponse.Silent;
        }

        return candidate.Action switch
        {
            InterventionActionKind.Silent =>
                HasNoPayload(candidate) ? InterventionResponse.Silent : InterventionResponse.Silent,

            InterventionActionKind.MicroSplit =>
                window is InterventionWindow.ColdStart or InterventionWindow.Stall &&
                IsValidMicroSplit(candidate.MicroSplit) &&
                candidate.Unblock is null &&
                candidate.Reinforce is null
                    ? candidate
                    : InterventionResponse.Silent,

            InterventionActionKind.Unblock =>
                window is InterventionWindow.Stall &&
                IsValidUnblock(candidate.Unblock) &&
                candidate.MicroSplit is null &&
                candidate.Reinforce is null
                    ? candidate
                    : InterventionResponse.Silent,

            InterventionActionKind.Reinforce =>
                window is InterventionWindow.Closure &&
                IsValidReinforce(candidate.Reinforce) &&
                candidate.MicroSplit is null &&
                candidate.Unblock is null
                    ? candidate
                    : InterventionResponse.Silent,

            _ => InterventionResponse.Silent
        };
    }

    private static bool HasNoPayload(InterventionResponse candidate) =>
        candidate.MicroSplit is null && candidate.Unblock is null && candidate.Reinforce is null;

    private static bool IsValidMicroSplit(MicroSplitPayload? payload)
    {
        if (payload?.Candidates is null ||
            payload.Candidates.Count is < 1 or > 3)
        {
            return false;
        }

        if (payload.Candidates.Count(item => item.IsFiveMinuteStarter) != 1)
        {
            return false;
        }

        return payload.Candidates.All(item =>
            !string.IsNullOrWhiteSpace(item.ActionText) &&
            item.ActionText.Length <= 120 &&
            !string.IsNullOrWhiteSpace(item.CompletionStandard) &&
            item.CompletionStandard.Length <= 200 &&
            item.DoNotDo is not null &&
            item.DoNotDo.Length <= 200);
    }

    private static bool IsValidUnblock(UnblockPayload? payload) =>
        payload is not null &&
        !string.IsNullOrWhiteSpace(payload.Title) &&
        payload.Title.Length <= 80 &&
        !string.IsNullOrWhiteSpace(payload.Body) &&
        payload.Body.Length <= 2000;

    private static bool IsValidReinforce(ReinforcePayload? payload)
    {
        if (payload is null ||
            string.IsNullOrWhiteSpace(payload.CompletedActionSummary) ||
            payload.CompletedActionSummary.Length > 120 ||
            string.IsNullOrWhiteSpace(payload.ProgressDelta) ||
            payload.ProgressDelta.Length > 40)
        {
            return false;
        }

        var banned = new[] { "积分", "分数", "连续打卡", "streak", "score", "路线菜单" };
        var haystack = payload.CompletedActionSummary + payload.ProgressDelta;
        return banned.All(token => haystack.IndexOf(token, StringComparison.OrdinalIgnoreCase) < 0);
    }
}
