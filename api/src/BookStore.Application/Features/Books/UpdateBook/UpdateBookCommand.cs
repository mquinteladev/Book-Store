using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Application.Features.Books.UpdateBook;

public sealed record UpdateBookCommand(Guid Id, Genre Genre, decimal Price, int Stock, string? Description)
    : IRequest<BookDto>;
