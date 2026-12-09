using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Application.Features.Books.UpdateBook;

/// <summary>
/// Store-owned fields only. Open Library data (title, author, ISBN, key, ...) is fixed once the book is added.
/// </summary>
public sealed record UpdateBookCommand(Guid Id, Genre Genre, decimal Price, int Stock, string? Description)
    : IRequest<BookDto>;
