using BookStore.Domain.Books;

namespace BookStore.Infrastructure.Persistence;

/// <summary>
/// Sample books so the grid isn't empty on first run. They use real Open Library keys, ISBNs and covers,
/// so they look like books added through the normal search flow.
/// </summary>
internal static class BookStoreSeeder
{
    public static async Task SeedAsync(BookStoreDbContext dbContext, CancellationToken cancellationToken)
    {
        dbContext.Books.AddRange(CreateSampleBooks());
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static Book[] CreateSampleBooks() =>
    [
        Sample("/works/OL3140822W", "To Kill a Mockingbird", "Harper Lee", "9788429774498", 1960, 14351077, Genre.Fiction, 14.99m, 12),
        Sample("/works/OL893414W", "Dune", "Frank Herbert", "9789606232237", 1965, 11481354, Genre.SciFi, 19.99m, 8),
        Sample("/works/OL27482W", "The Hobbit", "J.R.R. Tolkien", "9788445017210", 1937, 14627509, Genre.Fantasy, 16.50m, 10),
        Sample("/works/OL262454W", "The Hound of the Baskervilles", "Arthur Conan Doyle", "9781407016894", 1900, 8063264, Genre.Mystery, 9.99m, 6),
        Sample("/works/OL16085155W", "Steve Jobs", "Walter Isaacson", "9788535919714", 2011, 12374726, Genre.Biography, 22.00m, 4),
        Sample("/works/OL17075811W", "Sapiens", "Yuval Noah Harari", "9789734668465", 2011, 8634250, Genre.NonFiction, 24.99m, 7),
        Sample("/works/OL483391W", "Charlotte's Web", "E. B. White", "9780606045551", 1952, 8461797, Genre.Children, 8.99m, 15),
        Sample("/works/OL3378527W", "The Guns of August", "Barbara Tuchman", "9780786165759", 1962, 6616967, Genre.History, 18.75m, 3),
    ];

    private static Book Sample(
        string openLibraryKey,
        string title,
        string author,
        string isbn,
        int publishedYear,
        int coverId,
        Genre genre,
        decimal price,
        int stock) =>
        Book.Create(
            openLibraryKey,
            title,
            author,
            isbn,
            publishedYear,
            coverUrl: $"{BookRules.OpenLibraryCoversBaseUrl}b/id/{coverId}-M.jpg",
            genre,
            price,
            stock,
            description: null);
}
