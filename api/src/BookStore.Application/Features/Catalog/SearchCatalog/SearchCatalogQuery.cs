using MediatR;

namespace BookStore.Application.Features.Catalog.SearchCatalog;

/// <param name="Q">Title, author or ISBN; named after the query string parameter.</param>
public sealed record SearchCatalogQuery(string? Q) : IRequest<CatalogSearchResult>;
