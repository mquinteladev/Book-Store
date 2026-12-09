using MediatR;

namespace BookStore.Application.Features.Books.GetBookById;

public sealed record GetBookByIdQuery(Guid Id) : IRequest<BookDto>;
