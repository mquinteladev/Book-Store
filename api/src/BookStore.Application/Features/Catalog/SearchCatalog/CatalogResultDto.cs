namespace BookStore.Application.Features.Catalog.SearchCatalog;

public sealed record CatalogResultDto(
    string OpenLibraryKey,
    string Title,
    string Author,
    string? Isbn,
    int? PublishedYear,
    string? CoverUrl,
    bool AlreadyInStore = false);
