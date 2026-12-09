using BookStore.Application.Common.Abstractions;
using BookStore.Application.Features.Books.GetGenreCounts;
using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence.Queries;

namespace BookStore.Application.Tests.Features.Books;

public sealed class GetGenreCountsHandlerTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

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

    // Enum.Parse alone would accept the first three (a number, padding, a flags list); it rejects the last one, but
    // with an ArgumentException, so the case pins the error type.
    [Theory]
    [InlineData("999")]
    [InlineData(" SciFi ")]
    [InlineData("SciFi, Fiction")]
    [InlineData("scifi")]
    public async Task GetGenreCounts_WhenTheTableHoldsAnUnknownGenre_Throws(string storedGenre)
    {
        var handler = new GetGenreCountsHandler(new FixedStatistics(new GenreCountRow(storedGenre, 1)));

        await Should.ThrowAsync<InvalidOperationException>(
            () => handler.Handle(new GetGenreCountsQuery(), CancellationToken.None));
    }

    public void Dispose() => _database.Dispose();

    private sealed class FixedStatistics(params GenreCountRow[] rows) : IBookStatistics
    {
        public Task<IReadOnlyList<GenreCountRow>> GetGenreCountsAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<GenreCountRow>>(rows);
    }
}
