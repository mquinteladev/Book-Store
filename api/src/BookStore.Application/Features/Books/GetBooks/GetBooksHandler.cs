using System.Diagnostics;
using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Paging;
using BookStore.Domain.Books;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Application.Features.Books.GetBooks;

public sealed class GetBooksHandler(IBookStoreDbContext dbContext) : IRequestHandler<GetBooksQuery, PagedResult<BookDto>>
{
    public async Task<PagedResult<BookDto>> Handle(GetBooksQuery query, CancellationToken cancellationToken)
    {
        var books = dbContext.Books.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Genre))
        {
            if (!GenreParser.TryParse(query.Genre, out var genre))
            {
                throw new UnreachableException("GetBooksValidator rejects an unknown genre before this handler runs.");
            }

            books = books.Where(b => b.Genre == genre);
        }

        var totalCount = await books.CountAsync(cancellationToken);

        var items = await books
            .SortBy(query.SortBy, query.SortDirection)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(BookDto.Projection)
            .ToListAsync(cancellationToken);

        return new PagedResult<BookDto>(items, query.Page, query.PageSize, totalCount);
    }
}
