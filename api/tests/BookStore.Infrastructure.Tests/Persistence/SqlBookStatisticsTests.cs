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
                TestBooks.Create("/works/OL1W", genre: Genre.SciFi),
                TestBooks.Create("/works/OL2W", genre: Genre.SciFi),
                TestBooks.Create("/works/OL3W", genre: Genre.History));
            await context.SaveChangesAsync();
        }

        await using var queryContext = _database.CreateContext();
        var rows = await new SqlBookStatistics(queryContext).GetGenreCountsAsync(CancellationToken.None);

        rows.ShouldBe([new GenreCountRow("History", 1), new GenreCountRow("SciFi", 2)], ignoreOrder: true);
    }

    public void Dispose() => _database.Dispose();
}
