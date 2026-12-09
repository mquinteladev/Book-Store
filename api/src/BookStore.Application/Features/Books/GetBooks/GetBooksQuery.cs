using BookStore.Application.Common.Paging;
using MediatR;

namespace BookStore.Application.Features.Books.GetBooks;

/// <param name="Genre">A genre name, case-insensitive (e.g. "scifi"). A string, not the enum, so numbers like "2" are rejected.</param>
/// <param name="SortBy">One of <see cref="BookSorting.SortableFields"/>, case-insensitive. Default: title.</param>
/// <param name="SortDirection">"asc" or "desc". Default: asc.</param>
public sealed record GetBooksQuery(
    string? Genre = null,
    int Page = 1,
    int PageSize = 10,
    string? SortBy = null,
    string? SortDirection = null) : IRequest<PagedResult<BookDto>>;
