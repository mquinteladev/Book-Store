using MediatR;

namespace BookStore.Application.Features.Books.DeleteBook;

public sealed record DeleteBookCommand(Guid Id) : IRequest;
