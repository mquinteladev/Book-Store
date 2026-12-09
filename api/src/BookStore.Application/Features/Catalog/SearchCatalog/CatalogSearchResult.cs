namespace BookStore.Application.Features.Catalog.SearchCatalog;

/// <param name="TotalFound">How many matches the catalog has in total; only the first page is returned.</param>
public sealed record CatalogSearchResult(IReadOnlyList<CatalogResultDto> Items, int TotalFound);
