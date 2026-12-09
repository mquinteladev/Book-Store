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
        var url = $"search.json?q={Uri.EscapeDataString(query)}&fields={Fields}&limit={settings.SearchLimit}";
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
            ThrowIfAnyEntryIsNull(body);
            var result = OpenLibraryMapper.ToSearchResult(body, timeProvider.GetUtcNow().Year);

            logger.LogInformation(
                "Open Library search for {Query} returned {ResultCount} results ({StatusCode}) in {ElapsedMs} ms",
                query,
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

    private CatalogUnavailableException Unavailable(Exception exception, string query, long started, string reason)
    {
        logger.LogWarning(
            exception,
            "Open Library search failed for {Query} after {ElapsedMs} ms: {Reason}",
            query,
            ElapsedMs(started),
            reason);

        return new CatalogUnavailableException(exception);
    }

    private static long ElapsedMs(long started) => (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds;

    // The JSON options reject a null field but not a null inside a list, which would otherwise crash the mapper.
    private static void ThrowIfAnyEntryIsNull(OpenLibrarySearchResponse body)
    {
        if (body.Docs.Any(doc => doc is null || doc.Isbn?.Contains(null!) == true || doc.AuthorName?.Contains(null!) == true))
        {
            throw new JsonException("The response holds a null entry.");
        }
    }
}
