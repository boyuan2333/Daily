using ExecutionContinuity.App;
using ExecutionContinuity.Domain;
using System.Text.Json;
using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// 路线图步骤 6：规划侧鬼影 / 待采纳建议最小表面的 App 契约。
/// </summary>
public sealed class PendingSuggestionGhostContractTests
{
    private static string RepoRoot =>
        Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));

    private static string MainWindowXaml =>
        File.ReadAllText(Path.Combine(RepoRoot, "src", "ExecutionContinuity.App", "MainWindow.xaml"));

    private static string MainWindowCode =>
        File.ReadAllText(Path.Combine(RepoRoot, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

    [Fact]
    public void Planning_route_detail_hosts_a_single_named_ghost_region()
    {
        var xaml = MainWindowXaml;
        Assert.Contains("x:Name=\"PendingSuggestionGhostRegion\"", xaml);

        var detailIndex = xaml.IndexOf("x:Name=\"RouteDetailScrollViewer\"", StringComparison.Ordinal);
        var ghostIndex = xaml.IndexOf("x:Name=\"PendingSuggestionGhostRegion\"", StringComparison.Ordinal);
        Assert.True(detailIndex >= 0);
        Assert.True(ghostIndex > detailIndex);

        var guideStart = xaml.IndexOf("x:Name=\"GuidePanel\"", StringComparison.Ordinal);
        var guideEnd = xaml.IndexOf("x:Name=\"NoActivePanel\"", guideStart, StringComparison.Ordinal);
        Assert.True(guideStart >= 0 && guideEnd > guideStart);
        var guideSlice = xaml[guideStart..guideEnd];
        Assert.DoesNotContain("PendingSuggestionGhostRegion", guideSlice);
        Assert.DoesNotContain("待采纳建议", guideSlice);
    }

    [Fact]
    public void Ghost_surface_wires_adopt_and_strike_to_session_commands_without_ai_dialogs()
    {
        var code = MainWindowCode;
        Assert.Contains("PendingSuggestionGhostPresentation", code);
        Assert.Contains("PendingSuggestionGhostRegion", code);
        Assert.Contains("AdoptMicroSplitSuggestionAsync", code);
        Assert.Contains("StrikePendingSuggestionAsync", code);
        Assert.Contains("AdoptPendingSuggestionButton_Click", code);
        Assert.Contains("StrikePendingSuggestionButton_Click", code);

        var adoptHandler = SliceMethod(code, "AdoptPendingSuggestionButton_Click");
        var strikeHandler = SliceMethod(code, "StrikePendingSuggestionButton_Click");
        Assert.Contains("_session.AdoptMicroSplitSuggestionAsync", adoptHandler);
        Assert.Contains("_session.StrikePendingSuggestionAsync", strikeHandler);
        Assert.DoesNotContain("ContentDialog", adoptHandler);
        Assert.DoesNotContain("MessageDialog", adoptHandler);
        Assert.DoesNotContain("ContentDialog", strikeHandler);
        Assert.DoesNotContain("MessageDialog", strikeHandler);
        Assert.DoesNotContain("new ContentDialog", SliceMethod(code, "RenderPendingSuggestionGhost"));
    }

    [Fact]
    public void Ghost_region_is_hidden_when_ai_is_disabled_and_absent_from_guide_render_path()
    {
        var code = MainWindowCode;
        var presentation = File.ReadAllText(Path.Combine(
            RepoRoot,
            "src",
            "ExecutionContinuity.App",
            "PendingSuggestionGhostPresentation.cs"));
        Assert.Contains("AiInterventionEnabled", presentation);
        Assert.Contains("PendingSuggestionGhostPresentation.ForRoute", code);
        Assert.Contains("RenderPendingSuggestionGhost", code);
        Assert.Contains("RenderPendingSuggestionGhost(", SliceMethod(code, "RenderRouteDetail"));

        var render = SliceMethod(code, "Render");
        Assert.Contains("GuidePresentation.From", render);
        Assert.DoesNotContain("PendingSuggestionGhostRegion", render);
        Assert.DoesNotContain("PendingSuggestionGhostPresentation", render);
        Assert.DoesNotContain("RenderPendingSuggestionGhost", render);
    }

    [Fact]
    public void Presentation_lists_pending_ghosts_without_mutating_execution_or_steps()
    {
        var step = Step.Create("Write intro", "Intro exists", "No publish");
        var route = Route.Create("Article", step);
        var at = new DateTimeOffset(2026, 12, 12, 1, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);
        var payload = JsonSerializer.Serialize(new MicroSplitPayload(
        [
            new MicroSplitCandidate("List files", "Three paths", "No coding", true)
        ]));
        state = StateTransitions.CreatePendingSuggestion(
            state,
            route.Id,
            step.Id,
            PendingSuggestionKind.MicroSplit,
            payload,
            at);
        state = StateTransitions.SetAiInterventionEnabled(state, true);
        var before = state;

        var surface = PendingSuggestionGhostPresentation.ForRoute(state, route.Id);

        Assert.True(surface.IsVisible);
        var item = Assert.Single(surface.Items);
        Assert.Equal(PendingSuggestionKind.MicroSplit, item.Kind);
        Assert.Equal(state.PendingSuggestions[0].Id, item.SuggestionId);
        Assert.Contains("List files", item.Summary);
        Assert.True(item.CanAdopt);
        Assert.Equal(before.Execution, state.Execution);
        Assert.Equal(before.Routes, state.Routes);
        Assert.Equal(
            before.PendingSuggestions.Select(s => s.Status).ToArray(),
            state.PendingSuggestions.Select(s => s.Status).ToArray());
    }

    [Fact]
    public void Presentation_hides_surface_when_ai_is_off_even_if_pending_suggestions_exist()
    {
        var step = Step.Create("Draft", "Done", "Boundary");
        var route = Route.Create("Route", step);
        var at = new DateTimeOffset(2026, 12, 12, 2, 0, 0, TimeSpan.Zero);
        var state = StateTransitions.CreatePendingSuggestion(
            AppState.Create(route),
            route.Id,
            step.Id,
            PendingSuggestionKind.MicroSplit,
            "{}",
            at);

        Assert.False(state.AiInterventionEnabled);
        var surface = PendingSuggestionGhostPresentation.ForRoute(state, route.Id);

        Assert.False(surface.IsVisible);
        Assert.Empty(surface.Items);
    }

    [Fact]
    public void Presentation_builds_adopt_steps_from_micro_split_payload_without_touching_state()
    {
        var step = Step.Create("Keep", "Done", "Boundary");
        var route = Route.Create("Route", step);
        var at = new DateTimeOffset(2026, 12, 12, 3, 0, 0, TimeSpan.Zero);
        var payload = JsonSerializer.Serialize(new MicroSplitPayload(
        [
            new MicroSplitCandidate("Five-minute start", "Listed", "No deep work", true),
            new MicroSplitCandidate("Next slice", "Cut", "No merge", false)
        ]));
        var state = StateTransitions.SetAiInterventionEnabled(
            StateTransitions.CreatePendingSuggestion(
                AppState.Create(route),
                route.Id,
                step.Id,
                PendingSuggestionKind.MicroSplit,
                payload,
                at),
            true);
        var suggestion = state.PendingSuggestions[0];
        var before = state;

        var steps = PendingSuggestionGhostPresentation.StepsToAdopt(suggestion);

        Assert.Equal(2, steps.Count);
        Assert.Equal(["Five-minute start", "Next slice"], steps.Select(s => s.Action).ToArray());
        Assert.All(steps, s => Assert.False(s.IsCompleted));
        Assert.Equal(before, state);
        Assert.Equal(PendingSuggestionStatus.Pending, suggestion.Status);
        Assert.Equal(route.Steps.Count, state.Route(route.Id).Steps.Count);
    }

    private static string SliceMethod(string code, string methodName)
    {
        var markers = new[]
        {
            $"void {methodName}(",
            $"Task {methodName}(",
            $"async void {methodName}(",
            $"async Task {methodName}("
        };
        var start = -1;
        foreach (var marker in markers)
        {
            start = code.IndexOf(marker, StringComparison.Ordinal);
            if (start >= 0)
            {
                break;
            }
        }

        Assert.True(start >= 0, $"Missing method {methodName}");
        var brace = code.IndexOf('{', start);
        Assert.True(brace > start);
        var depth = 0;
        for (var i = brace; i < code.Length; i++)
        {
            if (code[i] == '{')
            {
                depth++;
            }
            else if (code[i] == '}')
            {
                depth--;
                if (depth == 0)
                {
                    return code[start..(i + 1)];
                }
            }
        }

        throw new InvalidOperationException($"Unbalanced braces for {methodName}");
    }
}
