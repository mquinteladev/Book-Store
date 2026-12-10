using System.Diagnostics;
using System.Net.Http.Json;
using System.Text.Json;
using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Catalog.SearchCatalog;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly.CircuitBreaker;
using Polly.Timeout;

namespace BookStore.Infrastructure.OpenLibrary;

internal sealed class OpenLibraryCatalog(
    HttpClient httpClient,
    IOptions<OpenLibraryOptions> options,
    TimeProvider timeProvider,
    ILogger<OpenLibraryCatalog> logger) : IBookCatalog
{
    private const string Fields = "key,title,author_name,first_publish_year,isbn,cover_i";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        RespectNullableAnnotations = true,
        RespectRequiredConstructorParameters = true,
    };

    public async Task<CatalogSearchResult> SearchAsync(string query, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var url = $"search.json?q={Uri.EscapeDataString(OpenLibraryQuery.ToPlainText(query))}&fields={Fields}&limit={settings.SearchLimit}";
        var started = Stopwatch.GetTimestamp();

        // The resilience handler's total timeout stops when the headers arrive; this one also covers reading the body.
        using var totalTimeout = new CancellationTokenSource(TimeSpan.FromSeconds(settings.TotalTimeoutSeconds), timeProvider);
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, totalTimeout.Token);

        try
        {
            using var response = await httpClient.GetAsync(url, deadline.Token);
            response.EnsureSuccessStatusCode();

            var body = await response.Content.ReadFromJsonAsync<OpenLibrarySearchResponse>(JsonOptions, deadline.Token)
                ?? throw new JsonException("The response body is empty.");
            var result = OpenLibraryMapper.ToSearchResult(body, timeProvider.GetUtcNow().Year);

            logger.LogInformation(
                "Open Library search ({QueryLength} characters) returned {ResultCount} results ({StatusCode}) in {ElapsedMs} ms",
                query.Length,
                result.Items.Count,
                (int)response.StatusCode,
                ElapsedMs(started));

            return result;
        }
        // The caller gave up (e.g. the search dialog was closed): not an outage.
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception) when (exception is TimeoutRejectedException or OperationCanceledException)
        {
            throw Unavailable(exception, query, started, "timed out");
        }
        catch (BrokenCircuitException exception)
        {
            throw Unavailable(exception, query, started, "circuit open after repeated failures");
        }
        catch (HttpRequestException exception)
        {
            throw Unavailable(exception, query, started, exception.StatusCode is { } status ? $"status {(int)status}" : "network error");
        }
        catch (JsonException exception)
        {
            throw Unavailable(exception, query, started, "unexpected response body");
        }
    }

    // The search text stays out of these lines: people search for names. Its length is enough to spot odd input.
    private CatalogUnavailableException Unavailable(Exception exception, string query, long started, string reason)
    {
        logger.LogWarning(
            exception,
            "Open Library search ({QueryLength} characters) failed after {ElapsedMs} ms: {Reason}",
            query.Length,
            ElapsedMs(started),
            reason);

        return new CatalogUnavailableException(exception);
    }

    private static long ElapsedMs(long started) => (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds;
}
