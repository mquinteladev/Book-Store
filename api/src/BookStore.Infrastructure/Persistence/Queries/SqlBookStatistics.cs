using BookStore.Application.Common.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Infrastructure.Persistence.Queries;

/// <summary>
/// The hand-written SQL of the API: number of books per genre.
/// </summary>
public sealed class SqlBookStatistics(BookStoreDbContext dbContext) : IBookStatistics
{
    public async Task<IReadOnlyList<GenreCountRow>> GetGenreCountsAsync(CancellationToken cancellationToken) =>
        await dbContext.Database
            .SqlQuery<GenreCountRow>($"""
                SELECT "Genre", COUNT(*) AS "Count"
                FROM "Books"
                GROUP BY "Genre"
                """)
            .ToListAsync(cancellationToken);
}
