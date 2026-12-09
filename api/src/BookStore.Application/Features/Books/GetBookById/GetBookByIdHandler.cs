using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Application.Features.Books.GetBookById;

public sealed class GetBookByIdHandler(IBookStoreDbContext dbContext) : IRequestHandler<GetBookByIdQuery, BookDto>
{
    public async Task<BookDto> Handle(GetBookByIdQuery query, CancellationToken cancellationToken)
    {
        var book = await dbContext.Books
            .AsNoTracking()
            .Where(b => b.Id == query.Id)
            .Select(BookDto.Projection)
            .SingleOrDefaultAsync(cancellationToken);

        return book ?? throw NotFoundException.ForBook(query.Id);
    }
}
