using ExecutionContinuity.Domain;
using ExecutionContinuity.Persistence;
using Xunit;

namespace ExecutionContinuity.Persistence.Tests;

public sealed class BehavioralEventPersistenceTests
{
    [Fact]
    public async Task Behavioral_events_and_suggestions_survive_store_recreation()
    {
        var path = NewDatabasePath();
        try
        {
            var step = Step.Create("Action", "Done", "Boundary");
            var route = Route.Create("Route", step);
            var at = new DateTimeOffset(2026, 12, 11, 16, 0, 0, TimeSpan.Zero);
            var state = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);
            state = StateTransitions.RecordGuideStepShown(state, route.Id, step.Id, at.AddMinutes(1));
            state = StateTransitions.CreatePendingSuggestion(
                state,
                route.Id,
                step.Id,
                PendingSuggestionKind.Unblock,
                """{"title":"draft"}""",
                at.AddMinutes(2));
            state = StateTransitions.SetAiInterventionEnabled(state, true);

            await new SqliteStateStore(path).SaveAsync(state);
            var recovered = await new SqliteStateStore(path).LoadAsync();

            Assert.Equal(state.Execution.ActiveRouteId, recovered.Execution.ActiveRouteId);
            Assert.Equal(state.Execution.CurrentStepId, recovered.Execution.CurrentStepId);
            Assert.Single(recovered.BehavioralEvents);
            Assert.Single(recovered.PendingSuggestions);
            Assert.True(recovered.AiInterventionEnabled);
            Assert.Equal(state.History.Count, recovered.History.Count);
        }
        finally
        {
            DeleteDatabase(path);
        }
    }

    [Fact]
    public async Task Failed_save_does_not_persist_behavioral_event()
    {
        var path = NewDatabasePath();
        try
        {
            var step = Step.Create("Action", "Done", "Boundary");
            var route = Route.Create("Route", step);
            var at = new DateTimeOffset(2026, 12, 11, 17, 0, 0, TimeSpan.Zero);
            var initial = StateTransitions.SelectActiveRoute(AppState.Create(route), route.Id, at);
            await new SqliteStateStore(path).SaveAsync(initial);

            var candidate = StateTransitions.RecordGuideStepShown(
                initial,
                route.Id,
                step.Id,
                at.AddMinutes(1));
            var failing = new SqliteStateStore(
                path,
                beforeCommit: () => throw new InvalidOperationException("injected write failure"));

            await Assert.ThrowsAsync<InvalidOperationException>(() => failing.SaveAsync(candidate));

            var recovered = await new SqliteStateStore(path).LoadAsync();
            Assert.Equal(initial.Execution, recovered.Execution);
            Assert.Empty(recovered.BehavioralEvents);
        }
        finally
        {
            DeleteDatabase(path);
        }
    }

    [Fact]
    public async Task Legacy_payload_without_behavioral_fields_loads()
    {
        var path = NewDatabasePath();
        try
        {
            var route = Route.Create("Legacy", Step.Create("A", "B", "C"));
            var state = StateTransitions.SelectActiveRoute(
                AppState.Create(route),
                route.Id,
                new DateTimeOffset(2026, 12, 11, 18, 0, 0, TimeSpan.Zero));
            await new SqliteStateStore(path).SaveAsync(state);

            var recovered = await new SqliteStateStore(path).LoadAsync();
            Assert.Empty(recovered.BehavioralEvents);
            Assert.Empty(recovered.PendingSuggestions);
            Assert.False(recovered.AiInterventionEnabled);
        }
        finally
        {
            DeleteDatabase(path);
        }
    }

    private static string NewDatabasePath() =>
        Path.Combine(Path.GetTempPath(), $"execution-continuity-behavior-{Guid.NewGuid():N}.db");

    private static void DeleteDatabase(string path)
    {
        foreach (var candidate in new[] { path, path + "-wal", path + "-shm" })
        {
            if (File.Exists(candidate))
            {
                File.Delete(candidate);
            }
        }
    }
}
