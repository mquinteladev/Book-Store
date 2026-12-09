using BookStore.Application.Features.Catalog.SearchCatalog;
using BookStore.Domain.Books;

namespace BookStore.Infrastructure.OpenLibrary;

/// <summary>
/// Turns Open Library's sparse search results into catalog results that pass the AddBook validation.
/// </summary>
internal static class OpenLibraryMapper
{
    public const string UnknownAuthor = "Unknown author";

    public static CatalogSearchResult ToSearchResult(OpenLibrarySearchResponse response, string coversBaseUrl, int currentYear)
    {
        var items = response.Docs
            .Where(doc => !string.IsNullOrWhiteSpace(doc.Key) && !string.IsNullOrWhiteSpace(doc.Title))
            .Select(doc => ToCatalogResult(doc, coversBaseUrl, currentYear))
            .ToList();

        return new CatalogSearchResult(items, response.NumFound);
    }

    private static CatalogResultDto ToCatalogResult(OpenLibraryDoc doc, string coversBaseUrl, int currentYear)
    {
        var isbn = FirstValidIsbn(doc.Isbn);

        return new CatalogResultDto(
            doc.Key!,
            Truncate(doc.Title!, BookRules.MaxTitleLength),
            Truncate(JoinAuthors(doc.AuthorName), BookRules.MaxAuthorLength),
            isbn,
            ValidPublishedYear(doc.FirstPublishYear, currentYear),
            BuildCoverUrl(coversBaseUrl, doc.CoverI, isbn));
    }

    private static string JoinAuthors(IReadOnlyList<string>? authors) =>
        authors is { Count: > 0 } ? string.Join(", ", authors) : UnknownAuthor;

    // Uppercased so "x" and "X" can't be stored as two different ISBNs.
    private static string? FirstValidIsbn(IReadOnlyList<string>? isbns) =>
        isbns?.Select(isbn => isbn.ToUpperInvariant()).FirstOrDefault(BookRules.IsValidIsbn);

    private static int? ValidPublishedYear(int? year, int currentYear) =>
        year is not null && BookRules.IsValidPublishedYear(year.Value, currentYear) ? year : null;

    private static string? BuildCoverUrl(string coversBaseUrl, int? coverId, string? isbn) =>
        coverId is not null ? $"{coversBaseUrl}b/id/{coverId}-M.jpg"
        : isbn is not null ? $"{coversBaseUrl}b/isbn/{isbn}-M.jpg"
        : null;

    private static string Truncate(string value, int maxLength) => value.Length <= maxLength ? value : value[..maxLength];
}
