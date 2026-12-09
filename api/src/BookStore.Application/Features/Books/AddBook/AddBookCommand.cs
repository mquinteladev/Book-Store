using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Application.Features.Books.AddBook;

/// <summary>
/// The catalog result the user selected, sent back by the client, plus the store-owned fields.
/// The API does not call Open Library again on save, so this is validated like any other input.
/// </summary>
public sealed record AddBookCommand(
    // From the selected catalog result
    string OpenLibraryKey,
    string Title,
    string Author,
    string? Isbn,
    int? PublishedYear,
    string? CoverUrl,
    // Store-owned
    Genre Genre,
    decimal Price,
    int Stock = 0,
    string? Description = null) : IRequest<BookDto>;
