using System.Diagnostics;
using System.Linq.Expressions;
using BookStore.Domain.Books;

namespace BookStore.Application.Features.Books.GetBooks;

/// <summary>
/// The whitelist of sortable fields. Anything not listed here is rejected instead of being silently ignored.
/// </summary>
public static class BookSorting
{
    public const string Ascending = "asc";
    public const string Descending = "desc";

    private static readonly Dictionary<string, Func<IQueryable<Book>, bool, IOrderedQueryable<Book>>> SortsByField =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["title"] = (books, descending) => OrderBy(books, b => b.Title, descending),
            ["author"] = (books, descending) => OrderBy(books, b => b.Author, descending),
            ["publishedYear"] = (books, descending) => OrderBy(books, b => b.PublishedYear, descending),
            ["price"] = (books, descending) => OrderBy(books, b => b.Price, descending),
            ["stock"] = (books, descending) => OrderBy(books, b => b.Stock, descending),
            // Genre is stored as its name, so this sorts alphabetically, not in enum order.
            ["genre"] = (books, descending) => OrderBy(books, b => b.Genre, descending),
        };

    public static IReadOnlyCollection<string> SortableFields => SortsByField.Keys;

    public static IReadOnlyList<string> Directions { get; } = [Ascending, Descending];

    public static IOrderedQueryable<Book> SortBy(this IQueryable<Book> books, string? sortBy, string? sortDirection)
    {
        // An empty value (?sortBy=) means not sent, like an empty genre filter.
        if (!SortsByField.TryGetValue(string.IsNullOrWhiteSpace(sortBy) ? "title" : sortBy, out var sort))
        {
            throw new UnreachableException("GetBooksValidator rejects an unknown sort field before the query runs.");
        }

        var descending = string.Equals(sortDirection, Descending, StringComparison.OrdinalIgnoreCase);

        // Tie-breaker: without it, books with the same price could swap places between pages.
        return sort(books, descending).ThenBy(b => b.Id);
    }

    private static IOrderedQueryable<Book> OrderBy<TKey>(
        IQueryable<Book> books,
        Expression<Func<Book, TKey>> key,
        bool descending) =>
        descending ? books.OrderByDescending(key) : books.OrderBy(key);
}
