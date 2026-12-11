using ExecutionContinuity.Domain;
using System.Text.Json;

namespace ExecutionContinuity.App;

/// <summary>
/// 规划路线详情上的待采纳建议（鬼影）呈现模型。只读；不改执行状态。
/// </summary>
public sealed record PendingSuggestionGhostItem(
    Guid SuggestionId,
    PendingSuggestionKind Kind,
    string Summary,
    bool CanAdopt);

public sealed record PendingSuggestionGhostSurface(
    bool IsVisible,
    IReadOnlyList<PendingSuggestionGhostItem> Items)
{
    public static PendingSuggestionGhostSurface Hidden { get; } =
        new(false, Array.Empty<PendingSuggestionGhostItem>());
}

public static class PendingSuggestionGhostPresentation
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public static PendingSuggestionGhostSurface ForRoute(AppState state, Guid routeId)
    {
        if (!state.AiInterventionEnabled)
        {
            return PendingSuggestionGhostSurface.Hidden;
        }

        var items = state.PendingSuggestions
            .Where(item =>
                item.RouteId == routeId &&
                item.Status == PendingSuggestionStatus.Pending)
            .OrderBy(item => item.CreatedAt)
            .Select(Describe)
            .ToArray();

        return items.Length == 0
            ? PendingSuggestionGhostSurface.Hidden
            : new PendingSuggestionGhostSurface(true, items);
    }

    public static IReadOnlyList<Step> StepsToAdopt(PendingSuggestion suggestion)
    {
        if (suggestion.Kind != PendingSuggestionKind.MicroSplit)
        {
            throw new InvalidOperationException("Only a micro-split suggestion can be adopted into steps.");
        }

        var payload = JsonSerializer.Deserialize<MicroSplitPayload>(suggestion.PayloadJson, JsonOptions)
            ?? throw new InvalidOperationException("The micro-split payload is missing.");
        if (payload.Candidates is null || payload.Candidates.Count == 0)
        {
            throw new InvalidOperationException("The micro-split payload has no candidates.");
        }

        return payload.Candidates
            .Select(candidate => Step.Create(
                candidate.ActionText,
                candidate.CompletionStandard,
                candidate.DoNotDo ?? string.Empty))
            .ToArray();
    }

    private static PendingSuggestionGhostItem Describe(PendingSuggestion suggestion)
    {
        return new PendingSuggestionGhostItem(
            suggestion.Id,
            suggestion.Kind,
            Summarize(suggestion),
            CanAdopt: suggestion.Kind == PendingSuggestionKind.MicroSplit);
    }

    private static string Summarize(PendingSuggestion suggestion)
    {
        try
        {
            return suggestion.Kind switch
            {
                PendingSuggestionKind.MicroSplit => SummarizeMicroSplit(suggestion.PayloadJson),
                PendingSuggestionKind.Unblock => SummarizeUnblock(suggestion.PayloadJson),
                _ => suggestion.Kind.ToString()
            };
        }
        catch (JsonException)
        {
            return suggestion.Kind.ToString();
        }
    }

    private static string SummarizeMicroSplit(string payloadJson)
    {
        var payload = JsonSerializer.Deserialize<MicroSplitPayload>(payloadJson, JsonOptions);
        if (payload?.Candidates is null || payload.Candidates.Count == 0)
        {
            return "MICRO_SPLIT";
        }

        return string.Join(
            " · ",
            payload.Candidates.Select(candidate => candidate.ActionText.Trim()));
    }

    private static string SummarizeUnblock(string payloadJson)
    {
        var payload = JsonSerializer.Deserialize<UnblockPayload>(payloadJson, JsonOptions);
        if (payload is null || string.IsNullOrWhiteSpace(payload.Title))
        {
            return "UNBLOCK";
        }

        return payload.Title.Trim();
    }
}
