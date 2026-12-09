using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Catalog.SearchCatalog;

namespace BookStore.Tests.Shared;

internal sealed class FakeBookCatalog : IBookCatalog
{
    public CatalogSearchResult Result { get; set; } = new([], 0);

    public bool IsDown { get; set; }

    public string? LastQuery { get; private set; }

    public Task<CatalogSearchResult> SearchAsync(string query, CancellationToken cancellationToken)
    {
        LastQuery = query;
        return IsDown
            ? Task.FromException<CatalogSearchResult>(new CatalogUnavailableException(new HttpRequestException("Open Library is down.")))
            : Task.FromResult(Result);
    }
}
