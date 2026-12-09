using BookStore.Application.Features.Catalog.SearchCatalog;

namespace BookStore.Application.Common.Abstractions;

/// <summary>
/// The external book catalog (Open Library). Throws <see cref="Exceptions.CatalogUnavailableException"/> when it can't answer.
/// </summary>
public interface IBookCatalog
{
    Task<CatalogSearchResult> SearchAsync(string query, CancellationToken cancellationToken);
}
