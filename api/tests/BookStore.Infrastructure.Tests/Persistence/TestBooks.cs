using BookStore.Domain.Books;

namespace BookStore.Infrastructure.Tests.Persistence;

internal static class TestBooks
{
    public static Book Create(string openLibraryKey = "/works/OL1W", string? isbn = null, Genre genre = Genre.Fiction) =>
        Book.Create(
            openLibraryKey,
            title: "Test Book",
            author: "Test Author",
            isbn,
            publishedYear: 2000,
            coverUrl: null,
            genre,
            price: 10m,
            stock: 1,
            description: null);
}
