namespace BookStore.Application.Common.Abstractions;

/// <summary>
/// Read-only figures computed with hand-written SQL. The SQL knows table and column names,
/// so it lives in Infrastructure; Application only sees the rows.
/// </summary>
public interface IBookStatistics
{
    /// <summary>
    /// Only genres that have at least one book.
    /// </summary>
    Task<IReadOnlyList<GenreCountRow>> GetGenreCountsAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Genre as the stored name, not the enum: a raw SQL query ignores the entity's enum-to-string conversion,
/// so an enum-typed row would misread 'SciFi'.
/// </summary>
public sealed record GenreCountRow(string Genre, int Count);
