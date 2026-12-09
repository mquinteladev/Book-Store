namespace BookStore.Application.Common.Abstractions;

/// <summary>
/// Figures computed with hand-written SQL, which lives in Infrastructure.
/// </summary>
public interface IBookStatistics
{
    /// <summary>Only genres that have at least one book.</summary>
    Task<IReadOnlyList<GenreCountRow>> GetGenreCountsAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Genre as the stored name: raw SQL skips the entity's enum conversion, so an enum here would misread 'SciFi'.
/// </summary>
public sealed record GenreCountRow(string Genre, int Count);
