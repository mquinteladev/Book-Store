using BookStore.Application.Common.Abstractions;
using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence.Queries;

namespace BookStore.Infrastructure.Tests.Persistence;

public sealed class SqlBookStatisticsTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task SqlBookStatistics_GroupsBooksByGenre()
    {
        await using (var context = _database.CreateContext())
        {
            context.Books.AddRange(
                new BookBuilder().WithOpenLibraryKey("/works/OL1W").WithGenre(Genre.SciFi).Build(),
                new BookBuilder().WithOpenLibraryKey("/works/OL2W").WithGenre(Genre.SciFi).Build(),
                new BookBuilder().WithOpenLibraryKey("/works/OL3W").WithGenre(Genre.History).Build());
            await context.SaveChangesAsync();
        }

        await using var queryContext = _database.CreateContext();
        var rows = await new SqlBookStatistics(queryContext).GetGenreCountsAsync(CancellationToken.None);

        rows.ShouldBe([new GenreCountRow("History", 1), new GenreCountRow("SciFi", 2)], ignoreOrder: true);
    }

    public void Dispose() => _database.Dispose();
}
