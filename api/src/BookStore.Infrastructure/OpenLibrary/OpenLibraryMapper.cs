using BookStore.Application.Features.Catalog.SearchCatalog;
using BookStore.Domain.Books;

namespace BookStore.Infrastructure.OpenLibrary;

/// <summary>
/// Turns Open Library's sparse search results into catalog results that pass the AddBook validation.
/// </summary>
internal static class OpenLibraryMapper
{
    public const string UnknownAuthor = "Unknown author";

    public static CatalogSearchResult ToSearchResult(OpenLibrarySearchResponse response, int currentYear)
    {
        // Open Library is edited by its community, so a list can hold a null entry. That entry is skipped, not the whole
        // search: the JSON options catch a null field, but not a null inside a list.
        var items = response.Docs
            .OfType<OpenLibraryDoc>()
            .Where(doc => doc.Key is not null && BookRules.IsOpenLibraryWorkKey(doc.Key) && !string.IsNullOrWhiteSpace(doc.Title))
            .Select(doc => ToCatalogResult(doc, currentYear))
            .ToList();

        return new CatalogSearchResult(items, response.NumFound);
    }

    private static CatalogResultDto ToCatalogResult(OpenLibraryDoc doc, int currentYear)
    {
        var isbn = FirstValidIsbn(doc.Isbn);

        return new CatalogResultDto(
            doc.Key!,
            Truncate(doc.Title!, BookRules.MaxTitleLength),
            Truncate(JoinAuthors(doc.AuthorName), BookRules.MaxAuthorLength),
            isbn,
            ValidPublishedYear(doc.FirstPublishYear, currentYear),
            BuildCoverUrl(doc.CoverI, isbn));
    }

    private static string JoinAuthors(IReadOnlyList<string?>? authors)
    {
        var names = authors?.Where(name => !string.IsNullOrWhiteSpace(name)).ToList() ?? [];
        return names.Count > 0 ? string.Join(", ", names) : UnknownAuthor;
    }

    // Uppercased so "x" and "X" can't be stored as two different ISBNs.
    private static string? FirstValidIsbn(IReadOnlyList<string?>? isbns) =>
        isbns?.OfType<string>().Select(isbn => isbn.ToUpperInvariant()).FirstOrDefault(BookRules.IsValidIsbn);

    private static int? ValidPublishedYear(int? year, int currentYear) =>
        year is not null && BookRules.IsValidPublishedYear(year.Value, currentYear) ? year : null;

    private static string? BuildCoverUrl(int? coverId, string? isbn) =>
        coverId is not null ? $"{BookRules.OpenLibraryCoversBaseUrl}b/id/{coverId}-M.jpg"
        : isbn is not null ? $"{BookRules.OpenLibraryCoversBaseUrl}b/isbn/{isbn}-M.jpg"
        : null;

    private static string Truncate(string value, int maxLength) => value.Length <= maxLength ? value : value[..maxLength];
}
