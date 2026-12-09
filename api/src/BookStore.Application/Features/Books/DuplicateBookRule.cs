using System.Linq.Expressions;
using BookStore.Domain.Books;

namespace BookStore.Application.Features.Books;

/// <summary>
/// What "already in the store" means: the same Open Library work key (so two editions of one work count as one book),
/// or the same ISBN when there is one. Books without an ISBN never match each other by ISBN.
/// </summary>
public static class DuplicateBookRule
{
    public static Expression<Func<Book, bool>> SameBookAs(string openLibraryKey, string? isbn) =>
        isbn is null
            ? book => book.OpenLibraryKey == openLibraryKey
            : book => book.OpenLibraryKey == openLibraryKey || book.Isbn == isbn;

    /// <summary>
    /// Every stored book that is the same book as at least one of the candidates, in one query.
    /// </summary>
    public static Expression<Func<Book, bool>> SameBookAsAny(
        IReadOnlyCollection<string> openLibraryKeys,
        IReadOnlyCollection<string> isbns) =>
        book => openLibraryKeys.Contains(book.OpenLibraryKey) || (book.Isbn != null && isbns.Contains(book.Isbn));
}
