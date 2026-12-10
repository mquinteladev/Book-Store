using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Correlation;
using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Catalog.SearchCatalog;
using BookStore.Infrastructure.OpenLibrary;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly.CircuitBreaker;

namespace BookStore.Infrastructure.Tests.OpenLibrary;

public sealed class OpenLibraryCatalogTests : IDisposable
{
    private const string UserAgent = "BookStoreTests/1.0 (+https://example.com/book-store)";

    private readonly StubHttpMessageHandler _openLibrary = new();
    private ServiceProvider _services;

    public OpenLibraryCatalogTests() => _services = BuildServices(totalTimeoutSeconds: 8);

    private ServiceProvider BuildServices(int totalTimeoutSeconds, int maxRetryAttempts = 1)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["OpenLibrary:BaseUrl"] = "https://openlibrary.org/",
                ["OpenLibrary:UserAgent"] = UserAgent,
                ["OpenLibrary:SearchLimit"] = "10",
                ["OpenLibrary:AttemptTimeoutSeconds"] = "1",
                ["OpenLibrary:TotalTimeoutSeconds"] = totalTimeoutSeconds.ToString(CultureInfo.InvariantCulture),
                ["OpenLibrary:MaxRetryAttempts"] = maxRetryAttempts.ToString(CultureInfo.InvariantCulture),
                ["OpenLibrary:RetryDelayMilliseconds"] = "1",
            })
            .Build();

        var services = new ServiceCollection()
            .AddFakeLogging()
            .AddSingleton<IConfiguration>(configuration)
            // The real clock: the resilience pipeline takes its timers from this, and a fake one would never fire.
            .AddSingleton(TimeProvider.System)
            .AddOpenLibraryCatalog();
        services.ConfigureHttpClientDefaults(client => client.ConfigurePrimaryHttpMessageHandler(() => _openLibrary));
        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task Search_MapsEachOpenLibraryResultToACatalogBook()
    {
        // The fixture lists foreign editions first; the mapper takes the first valid ISBN, whichever book it belongs to.
        const string FirstValidIsbnInFixture = "9789606232237";

        _openLibrary.RespondWith(HttpStatusCode.OK, await File.ReadAllTextAsync("OpenLibrary/Fixtures/search-dune.json"));

        var result = await SearchAsync("dune");

        result.TotalFound.ShouldBe(48461);
        result.Items.Count.ShouldBe(10);
        result.Items[0].ShouldBe(new CatalogResultDto(
            OpenLibraryKey: "/works/OL893414W",
            Title: "Dune",
            Author: "Frank Herbert",
            Isbn: FirstValidIsbnInFixture,
            PublishedYear: 1965,
            CoverUrl: "https://covers.openlibrary.org/b/id/11481354-M.jpg"));
    }

    [Fact]
    public async Task Search_TurnsControlCharactersInTitleAndAuthorIntoSpaces()
    {
        _openLibrary.RespondWithDocs(new
        {
            key = "/works/OL45804W",
            title = "Dune\nMessiah",
            author_name = new[] { "Frank\tHerbert" },
        });

        var item = (await SearchAsync("dune messiah")).Items.ShouldHaveSingleItem();

        item.Title.ShouldBe("Dune Messiah");
        item.Author.ShouldBe("Frank Herbert");
    }

    [Fact]
    public async Task Search_LogsTheLengthOfTheSearchText_NotTheText()
    {
        _openLibrary.RespondWithDocs();
        await SearchAsync("frank herbert");

        _openLibrary.RespondWith(HttpStatusCode.InternalServerError, "");
        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("frank herbert"));

        var logged = _services.GetFakeLogCollector().GetSnapshot()
            .Where(record => record.Level >= LogLevel.Information && record.Category!.Contains("OpenLibrary"))
            .ToList();
        logged.Count.ShouldBe(2);
        logged.ShouldAllBe(record => !record.Message.Contains("frank herbert") && record.Message.Contains("13 characters"));
    }

    [Fact]
    public async Task Search_JoinsMultipleAuthors()
    {
        _openLibrary.RespondWithDocs(new
        {
            key = "/works/OL19618275W",
            title = "Dune: House Atreides",
            author_name = new[] { "Brian Herbert", "Kevin J. Anderson" },
        });

        var result = await SearchAsync("house atreides");

        result.Items.ShouldHaveSingleItem().Author.ShouldBe("Brian Herbert, Kevin J. Anderson");
    }

    [Fact]
    public async Task Search_CutsTitleAndAuthorTo300Characters()
    {
        _openLibrary.RespondWithDocs(new
        {
            key = "/works/OL1W",
            title = new string('t', 301),
            author_name = new[] { new string('a', 301) },
        });

        var item = (await SearchAsync("long")).Items.ShouldHaveSingleItem();

        item.Title.ShouldBe(new string('t', 300));
        item.Author.ShouldBe(new string('a', 300));
    }

    [Theory]
    [InlineData(new[] { "Frank Herbert", " ", "" }, "Frank Herbert")]
    [InlineData(new[] { " " }, OpenLibraryMapper.UnknownAuthor)]
    public async Task Search_LeavesOutBlankAuthorNames(string[] authors, string expected)
    {
        _openLibrary.RespondWithDocs(new { key = "/works/OL1W", title = "Dune", author_name = authors });

        var result = await SearchAsync("dune");

        result.Items.ShouldHaveSingleItem().Author.ShouldBe(expected);
    }

    [Fact]
    public async Task Search_PicksTheFirstValidIsbn_Uppercased()
    {
        _openLibrary.RespondWithDocs(new
        {
            key = "/works/OL1W",
            title = "Some Book",
            isbn = new[] { "12345", "978-0441013593", "044101359x", "9780441013593" },
        });

        var item = (await SearchAsync("some book")).Items.ShouldHaveSingleItem();

        item.Isbn.ShouldBe("044101359X");
    }

    [Fact]
    public async Task Search_WithPublishedYearAfterNextYear_LeavesTheYearOut()
    {
        _openLibrary.RespondWithDocs(new { key = "/works/OL1W", title = "Some Book", first_publish_year = 3000 });

        var item = (await SearchAsync("some book")).Items.ShouldHaveSingleItem();

        item.PublishedYear.ShouldBeNull();
    }

    [Fact]
    public async Task Search_BuildsCoverUrlFromCoverId_ElseIsbn_ElseNull()
    {
        _openLibrary.RespondWithDocs(
            new { key = "/works/OL1W", title = "With cover id", cover_i = 42, isbn = new[] { "9780441013593" } },
            new { key = "/works/OL2W", title = "With ISBN only", isbn = new[] { "9780441013593" } },
            new { key = "/works/OL3W", title = "With neither" });

        var result = await SearchAsync("covers");

        result.Items.Select(item => item.CoverUrl).ShouldBe([
            "https://covers.openlibrary.org/b/id/42-M.jpg",
            "https://covers.openlibrary.org/b/isbn/9780441013593-M.jpg",
            null,
        ]);
    }

    [Fact]
    public async Task Search_WithMissingOptionalFields_StillReturnsTheBook()
    {
        _openLibrary.RespondWithDocs(new { key = "/works/OL1W", title = "Only a title" });

        var item = (await SearchAsync("only a title")).Items.ShouldHaveSingleItem();

        item.ShouldBe(new CatalogResultDto("/works/OL1W", "Only a title", OpenLibraryMapper.UnknownAuthor, null, null, null));
    }

    [Fact]
    public async Task Search_SkipsResultsThatCouldNotBeAdded()
    {
        _openLibrary.RespondWithDocs(
            new { key = "/works/OL1W", title = "Kept" },
            new { key = "/works/OL2W", title = "" },
            new { key = "/books/OL3M", title = "Edition key, not a work" },
            new { title = "No key" });

        var result = await SearchAsync("kept");

        result.Items.Select(item => item.Title).ShouldBe(["Kept"]);
    }

    [Fact]
    public async Task Search_SendsUserAgentAndLimit()
    {
        _openLibrary.RespondWithDocs();

        await SearchAsync("the hobbit");

        var request = _openLibrary.LastRequest.ShouldNotBeNull();
        request.Headers.UserAgent.ToString().ShouldBe(UserAgent);
        request.RequestUri!.Query.ShouldContain("q=the%20hobbit");
        request.RequestUri.Query.ShouldContain("limit=10");
    }

    // Open Library reads these as search operators: a leading "!" or "-" means NOT, which makes it scan everything
    // and time out. What the user types is searched as plain text.
    [Theory]
    [InlineData("!23", " 23")]
    [InlineData("-23", @"\-23")]
    [InlineData("Catch-22", @"Catch\-22")]
    [InlineData("Pride & Prejudice", @"Pride \& Prejudice")]
    [InlineData("C++", @"C\+\+")]
    [InlineData("NOT 23", "not 23")]
    [InlineData("war AND peace OR love", "war and peace or love")]
    [InlineData("Who's Afraid of Virginia Woolf?", "Who's Afraid of Virginia Woolf ")]
    [InlineData("title:dune", "title dune")]
    [InlineData("(a) [b] {c} \"d\" ~e* g^ h/i \\ j || k", " a   b   c   d   e  g  h i   j    k")]
    [InlineData("Notes on ANDROID", "Notes on ANDROID")]
    [InlineData("Caf\u00e9 No\u00ebl, Room #7 \u2014 100%", "Caf\u00e9 No\u00ebl, Room #7 \u2014 100%")]
    public async Task Search_SendsOpenLibraryOperatorsAsPlainText(string typed, string sent)
    {
        _openLibrary.RespondWithDocs();

        await SearchAsync(typed);

        var request = _openLibrary.LastRequest.ShouldNotBeNull();
        request.RequestUri!.Query.ShouldContain($"q={Uri.EscapeDataString(sent)}&", Case.Sensitive);
    }

    [Fact]
    public async Task CorrelationIdHandler_ForwardsHeader()
    {
        _openLibrary.RespondWithDocs();
        CorrelationContext.Id = "request-42";

        await SearchAsync("dune");

        _openLibrary.LastRequest!.Headers.GetValues(CorrelationContext.HeaderName).ShouldBe(["request-42"]);
    }

    [Fact]
    public async Task Search_WhenOpenLibraryKeepsFailing_ThrowsCatalogUnavailable()
    {
        _openLibrary.RespondWith(HttpStatusCode.InternalServerError, "");

        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("dune"));
    }

    [Fact]
    public async Task Search_WhenTheResponseIsOver1MB_ThrowsCatalogUnavailable()
    {
        _openLibrary.RespondWithDocs(new { key = "/works/OL45804W", title = new string('x', 1_100_000) });

        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("dune"));
    }

    [Fact]
    public async Task Search_WhenOpenLibraryReturnsSomethingOtherThanJson_ThrowsCatalogUnavailable()
    {
        _openLibrary.RespondWith(HttpStatusCode.OK, "<html>Service Unavailable</html>");

        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("dune"));
    }

    [Fact]
    public async Task Search_WhenTheResponseHoldsNullEntries_SkipsThemAndKeepsTheRest()
    {
        _openLibrary.RespondWith(HttpStatusCode.OK, """
            { "num_found": 3, "docs": [
                null,
                { "key": "/works/OL1W", "title": "Dune", "isbn": [null, "9780441013593"], "author_name": [null, "Frank Herbert"] },
                { "key": "/works/OL2W", "title": "Dune Messiah", "isbn": [null], "author_name": [null] }
            ] }
            """);

        var result = await SearchAsync("dune");

        result.Items.Select(item => (item.OpenLibraryKey, item.Author, item.Isbn)).ShouldBe([
            ("/works/OL1W", "Frank Herbert", "9780441013593"),
            ("/works/OL2W", OpenLibraryMapper.UnknownAuthor, null),
        ]);
    }

    [Fact]
    public async Task Search_WhenEveryAttemptTimesOut_ThrowsCatalogUnavailable()
    {
        _openLibrary.NeverRespond();

        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("dune"));
    }

    [Fact]
    public async Task Search_WhenTheCircuitIsOpen_ThrowsCatalogUnavailable()
    {
        _openLibrary.Throw(new BrokenCircuitException());

        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("dune"));
    }

    [Fact]
    public async Task Search_WhenTheFirstAttemptFails_RetriesAndReturnsResults()
    {
        _openLibrary.RespondInTurn(
            new HttpResponseMessage(HttpStatusCode.InternalServerError),
            new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(new { num_found = 1, docs = new[] { new { key = "/works/OL1W", title = "Dune" } } }) });

        var result = await SearchAsync("dune");

        result.Items.ShouldHaveSingleItem().Title.ShouldBe("Dune");
    }

    [Fact]
    public void AddOpenLibraryCatalog_WithZeroTotalTimeout_RejectsTheOptions()
    {
        _services.Dispose();
        _services = BuildServices(totalTimeoutSeconds: 0);

        Should.Throw<OptionsValidationException>(() => _services.GetRequiredService<IOptions<OpenLibraryOptions>>().Value);
    }

    [Fact]
    public void AddOpenLibraryCatalog_AppliesTheConfiguredTimeoutsAndRetries()
    {
        _services.Dispose();
        _services = BuildServices(totalTimeoutSeconds: 8, maxRetryAttempts: 2);

        var resilience = _services.GetRequiredService<IOptionsMonitor<HttpStandardResilienceOptions>>()
            .Get($"{nameof(IBookCatalog)}-standard");

        resilience.AttemptTimeout.Timeout.ShouldBe(TimeSpan.FromSeconds(1));
        resilience.TotalRequestTimeout.Timeout.ShouldBe(TimeSpan.FromSeconds(8));
        resilience.Retry.MaxRetryAttempts.ShouldBe(2);
        resilience.Retry.Delay.ShouldBe(TimeSpan.FromMilliseconds(1));
    }

    [Fact]
    public async Task Search_WhenOpenLibraryStallsMidResponse_ThrowsCatalogUnavailableWithinTheTotalTimeout()
    {
        _services.Dispose();
        _services = BuildServices(totalTimeoutSeconds: 2);
        _openLibrary.SendHeadersThenStall();

        // WaitAsync only stops the test from hanging if the limit is missing.
        await Should.ThrowAsync<CatalogUnavailableException>(() => SearchAsync("dune").WaitAsync(TimeSpan.FromSeconds(10)));
    }

    [Fact]
    public async Task Search_WhenCallerCancelsDuringTheRequest_RethrowsCancellation()
    {
        _openLibrary.NeverRespond();
        using var closedDialog = new CancellationTokenSource();
        var search = SearchAsync("dune", closedDialog.Token);
        await _openLibrary.RequestReceived.Task;

        await closedDialog.CancelAsync();

        await Should.ThrowAsync<OperationCanceledException>(() => search);
    }

    public void Dispose() => _services.Dispose();

    private Task<CatalogSearchResult> SearchAsync(string query, CancellationToken cancellationToken = default) =>
        _services.GetRequiredService<IBookCatalog>().SearchAsync(query, cancellationToken);
}
