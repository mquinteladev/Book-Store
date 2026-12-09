using BookStore.Application.Features.Catalog.SearchCatalog;

namespace BookStore.Application.Tests.Features.Catalog;

public sealed class SearchCatalogHandlerTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();
    private readonly FakeBookCatalog _catalog = new();

    [Fact]
    public async Task SearchCatalog_MarksResultsAlreadyInStore()
    {
        await _database.AddAsync(
            new BookBuilder().WithOpenLibraryKey("/works/OL893414W").Build(),
            new BookBuilder().WithOpenLibraryKey("/works/OL1W").WithIsbn("9780441013593").Build());
        _catalog.Result = new CatalogSearchResult(
            [
                CatalogResult("/works/OL893414W", isbn: null),
                CatalogResult("/works/OL2W", isbn: "9780441013593"),
                CatalogResult("/works/OL3W", isbn: "9780000000002"),
            ],
            TotalFound: 3);

        var result = await SendAsync(new SearchCatalogQuery("dune"));

        result.Items.Select(item => (item.OpenLibraryKey, item.AlreadyInStore)).ShouldBe([
            ("/works/OL893414W", true),
            ("/works/OL2W", true),
            ("/works/OL3W", false),
        ]);
    }

    [Fact]
    public async Task SearchCatalog_ResultWithoutIsbn_IsNotMarkedByAnotherBookWithoutIsbn()
    {
        await _database.AddAsync(new BookBuilder().WithOpenLibraryKey("/works/OL1W").WithIsbn(null).Build());
        _catalog.Result = new CatalogSearchResult(
            [CatalogResult("/works/OL1W", isbn: null), CatalogResult("/works/OL2W", isbn: null)],
            TotalFound: 2);

        var result = await SendAsync(new SearchCatalogQuery("dune"));

        result.Items.Select(item => item.AlreadyInStore).ShouldBe([true, false]);
    }

    [Fact]
    public async Task SearchCatalog_SendsTheTrimmedTextToTheCatalog()
    {
        await SendAsync(new SearchCatalogQuery("  dune  "));

        _catalog.LastQuery.ShouldBe("dune");
    }

    public void Dispose() => _database.Dispose();

    private static CatalogResultDto CatalogResult(string openLibraryKey, string? isbn) =>
        new(openLibraryKey, "Title", "Author", isbn, PublishedYear: null, CoverUrl: null);

    private async Task<CatalogSearchResult> SendAsync(SearchCatalogQuery query)
    {
        await using var context = _database.CreateContext();
        return await new SearchCatalogHandler(_catalog, context).Handle(query, CancellationToken.None);
    }
}
