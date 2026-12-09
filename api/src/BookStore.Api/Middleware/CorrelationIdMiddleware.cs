using System.Text.RegularExpressions;
using BookStore.Application.Common.Correlation;
using Serilog.Context;

namespace BookStore.Api.Middleware;

internal sealed partial class CorrelationIdMiddleware(RequestDelegate next)
{
    private const int MaxLength = 64;

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = AcceptOrCreate(context.Request.Headers[CorrelationContext.HeaderName]);
        CorrelationContext.Id = correlationId;

        // Added when the response starts: the exception handler clears headers before it writes an error.
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[CorrelationContext.HeaderName] = correlationId;
            return Task.CompletedTask;
        });

        using (LogContext.PushProperty("CorrelationId", correlationId))
        {
            await next(context);
        }
    }

    // The incoming id is written to every log line, so anything long or unusual is replaced.
    private static string AcceptOrCreate(string? incoming) =>
        incoming is { Length: > 0 and <= MaxLength } && AllowedPattern().IsMatch(incoming)
            ? incoming
            : Guid.NewGuid().ToString("N");

    // \z, not $: $ also matches before a final line break.
    [GeneratedRegex(@"^[A-Za-z0-9._:-]+\z")]
    private static partial Regex AllowedPattern();
}
