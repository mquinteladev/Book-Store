namespace BookStore.Infrastructure.OpenLibrary;

internal sealed record OpenLibrarySearchResponse(int NumFound, IReadOnlyList<OpenLibraryDoc?> Docs);

// Every field may be missing from a search result; the mapper decides what to do without it.
internal sealed record OpenLibraryDoc(
    string? Key = null,
    string? Title = null,
    IReadOnlyList<string?>? AuthorName = null,
    int? FirstPublishYear = null,
    IReadOnlyList<string?>? Isbn = null,
    int? CoverI = null);
