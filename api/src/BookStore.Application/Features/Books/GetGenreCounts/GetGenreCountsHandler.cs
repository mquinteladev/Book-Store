using BookStore.Application.Common.Abstractions;
using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Application.Features.Books.GetGenreCounts;

public sealed class GetGenreCountsHandler(IBookStatistics statistics)
    : IRequestHandler<GetGenreCountsQuery, IReadOnlyList<GenreCountDto>>
{
    public async Task<IReadOnlyList<GenreCountDto>> Handle(GetGenreCountsQuery query, CancellationToken cancellationToken)
    {
        var rows = await statistics.GetGenreCountsAsync(cancellationToken);
        var countsByGenre = rows.ToDictionary(row => StoredGenre(row.Genre), row => row.Count);

        // The SQL only returns genres that have books; the genre dropdown needs every genre, in enum order.
        return Enum.GetValues<Genre>()
            .Select(genre => new GenreCountDto(genre, countsByGenre.GetValueOrDefault(genre)))
            .ToList();
    }

    // The column only ever holds exact enum names, so anything else is corrupt data and should fail loudly. Enum.Parse
    // alone would accept "999" or " SciFi " and the count would vanish; GenreParser is lenient because it reads client input.
    private static Genre StoredGenre(string value) =>
        Enum.GetNames<Genre>().Contains(value, StringComparer.Ordinal)
            ? Enum.Parse<Genre>(value)
            : throw new InvalidOperationException($"The books table holds an unknown genre '{value}'.");
}
