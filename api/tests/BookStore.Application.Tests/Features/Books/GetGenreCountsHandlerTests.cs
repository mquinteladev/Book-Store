using BookStore.Application.Features.Books.GetGenreCounts;
using BookStore.Application.Tests.TestSupport;
using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence.Queries;

namespace BookStore.Application.Tests.Features.Books;

public sealed class GetGenreCountsHandlerTests : IDisposable
{
    private readonly TestDatabase _database = new();

    [Fact]
    public async Task GetGenreCounts_ReturnsAllGenres_IncludingZero_InEnumOrder()
    {
        await _database.AddAsync(
            new BookBuilder().WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithGenre(Genre.History).Build());

        await using var context = _database.CreateContext();
        var handler = new GetGenreCountsHandler(new SqlBookStatistics(context));
        var result = await handler.Handle(new GetGenreCountsQuery(), CancellationToken.None);

        result.ShouldBe(
        [
            new GenreCountDto(Genre.Fiction, 0),
            new GenreCountDto(Genre.SciFi, 2),
            new GenreCountDto(Genre.Fantasy, 0),
            new GenreCountDto(Genre.Mystery, 0),
            new GenreCountDto(Genre.Biography, 0),
            new GenreCountDto(Genre.NonFiction, 0),
            new GenreCountDto(Genre.Children, 0),
            new GenreCountDto(Genre.History, 1),
        ]);
    }

    public void Dispose() => _database.Dispose();
}
