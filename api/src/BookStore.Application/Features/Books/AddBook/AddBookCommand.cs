using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Application.Features.Books.AddBook;

/// <summary>
/// The catalog result the user selected, sent back by the client, plus the store-owned fields.
/// The API does not call Open Library again on save, so this is validated like any other input.
/// </summary>
// Properties, not a positional record: optional fields sit between required ones, in request-body order,
// and a missing `required` field fails JSON binding instead of defaulting.
public sealed record AddBookCommand : IRequest<BookDto>
{
    // From the selected catalog result
    public required string OpenLibraryKey { get; init; }
    public required string Title { get; init; }
    public required string Author { get; init; }
    public string? Isbn { get; init; }
    public int? PublishedYear { get; init; }
    public string? CoverUrl { get; init; }

    // Store-owned
    public required Genre Genre { get; init; }
    public required decimal Price { get; init; }
    public int Stock { get; init; }
    public string? Description { get; init; }
}
