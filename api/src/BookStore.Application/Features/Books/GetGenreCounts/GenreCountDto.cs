using BookStore.Domain.Books;

namespace BookStore.Application.Features.Books.GetGenreCounts;

public sealed record GenreCountDto(Genre Genre, int Count);
