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
}
