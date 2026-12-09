namespace BookStore.Application.Common.Paging;

/// <summary>
/// One page of results plus the total, so the client can draw its paginator.
/// </summary>
public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);
