using ExecutionContinuity.Domain;

namespace ExecutionContinuity.App;

public static class ReviewPresentation
{
    public static IReadOnlyList<HistoryEvent> Timeline(AppState state) =>
        state.History
            .OrderByDescending(item => item.OccurredAt)
            .ToArray();
}
