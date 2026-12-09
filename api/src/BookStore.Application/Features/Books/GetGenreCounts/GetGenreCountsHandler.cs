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
        // Strict on purpose: the column only ever holds enum names, so any other value is corrupt data and should
        // fail loudly rather than be counted as a genre with no books. GenreParser is for client input.
        var countsByGenre = rows.ToDictionary(row => Enum.Parse<Genre>(row.Genre), row => row.Count);

        // The SQL only returns genres that have books; the genre dropdown needs every genre, in enum order.
        return Enum.GetValues<Genre>()
            .Select(genre => new GenreCountDto(genre, countsByGenre.GetValueOrDefault(genre)))
            .ToList();
    }
}
