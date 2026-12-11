namespace ExecutionContinuity.Domain;

public enum PendingSuggestionStatus
{
    Pending,
    Adopted,
    Struck
}

public enum PendingSuggestionKind
{
    MicroSplit,
    Unblock
}

public sealed record PendingSuggestion(
    Guid Id,
    Guid RouteId,
    Guid? StepId,
    PendingSuggestionKind Kind,
    PendingSuggestionStatus Status,
    string PayloadJson,
    DateTimeOffset CreatedAt)
{
    public static PendingSuggestion Create(
        Guid routeId,
        Guid? stepId,
        PendingSuggestionKind kind,
        string payloadJson,
        DateTimeOffset createdAt) =>
        new(
            Guid.NewGuid(),
            routeId,
            stepId,
            kind,
            PendingSuggestionStatus.Pending,
            payloadJson ?? string.Empty,
            createdAt);
}
