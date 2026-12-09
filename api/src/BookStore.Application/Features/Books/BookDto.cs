using System.Linq.Expressions;
using BookStore.Domain.Books;

namespace BookStore.Application.Features.Books;

public sealed record BookDto(
    Guid Id,
    string Title,
    string Author,
    string? Isbn,
    int? PublishedYear,
    string? CoverUrl,
    string OpenLibraryKey,
    string? Description,
    Genre Genre,
    decimal Price,
    int Stock,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc)
{
    /// <summary>
    /// An expression, not a method, so EF Core can translate it and select only these columns.
    /// </summary>
    public static readonly Expression<Func<Book, BookDto>> Projection = book => new BookDto(
        book.Id,
        book.Title,
        book.Author,
        book.Isbn,
        book.PublishedYear,
        book.CoverUrl,
        book.OpenLibraryKey,
        book.Description,
        book.Genre,
        book.Price,
        book.Stock,
        book.CreatedAtUtc,
        book.UpdatedAtUtc);

    private static readonly Func<Book, BookDto> FromBookCompiled = Projection.Compile();

    /// <summary>
    /// For commands, which already hold the entity. Reuses <see cref="Projection"/> so the mapping exists once.
    /// </summary>
    public static BookDto FromBook(Book book) => FromBookCompiled(book);
}
