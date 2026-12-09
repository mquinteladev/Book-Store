using System.Collections.Concurrent;
using Serilog.Core;
using Serilog.Events;

namespace BookStore.Api.Tests;

// Serilog picks up sinks registered in DI (ReadFrom.Services), so tests can read what the app logged.
internal sealed class LogCapture : ILogEventSink
{
    private readonly ConcurrentQueue<LogEvent> _events = new();

    public IReadOnlyList<LogEvent> Events => [.. _events];

    public void Emit(LogEvent logEvent) => _events.Enqueue(logEvent);

    public IEnumerable<LogEvent> From(string sourceContext) => Events.Where(logEvent =>
        logEvent.Properties.TryGetValue("SourceContext", out var value) && value.ToString() == $"\"{sourceContext}\"");
}
