using Serilog.Events;

namespace BookStore.Api.Tests.Startup;

public sealed class StartupLogTests
{
    // A reviewer's first run starts on an empty database, so its console should hold no warnings.
    [Fact]
    public async Task FirstStart_OnAnEmptyDatabase_LogsNoWarnings()
    {
        await using var factory = new BookStoreApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/books");

        response.EnsureSuccessStatusCode();
        factory.Logs.Events
            .Where(logEvent => logEvent.Level >= LogEventLevel.Warning)
            .Select(logEvent => logEvent.RenderMessage())
            .ShouldBeEmpty();
    }
}
