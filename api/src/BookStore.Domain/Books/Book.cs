using BookStore.Domain.Common;

namespace BookStore.Domain.Books;

/// <summary>
/// A book in the store. Open Library data (title, author, ISBN, key, ...) is fixed once the book is added;
/// only the store-owned fields can change afterwards, through <see cref="UpdateStoreDetails"/>.
/// </summary>
public sealed class Book : IAuditable
{
    public Guid Id { get; private set; }

    // From Open Library
    public string OpenLibraryKey { get; private set; } = null!;
    public string Title { get; private set; } = null!;
    public string Author { get; private set; } = null!;
    public string? Isbn { get; private set; }
    public int? PublishedYear { get; private set; }
    public string? CoverUrl { get; private set; }

    // Store-owned
    public Genre Genre { get; private set; }
    public decimal Price { get; private set; }
    public int Stock { get; private set; }
    public string? Description { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime UpdatedAtUtc { get; private set; }

    // Used by EF Core when loading from the database.
    private Book()
    {
    }

    public static Book Create(
        string openLibraryKey,
        string title,
        string author,
        string? isbn,
        int? publishedYear,
        string? coverUrl,
        Genre genre,
        decimal price,
        int stock,
        string? description)
    {
        Require(!string.IsNullOrWhiteSpace(openLibraryKey), "A book needs an Open Library key.");
        Require(!string.IsNullOrWhiteSpace(title), "A book needs a title.");
        Require(!string.IsNullOrWhiteSpace(author), "A book needs an author.");

        var book = new Book
        {
            Id = Guid.NewGuid(),
            OpenLibraryKey = openLibraryKey,
            Title = title,
            Author = author,
            Isbn = isbn,
            PublishedYear = publishedYear,
            CoverUrl = coverUrl,
        };
        book.UpdateStoreDetails(genre, price, stock, description);
        return book;
    }

    public void UpdateStoreDetails(Genre genre, decimal price, int stock, string? description)
    {
        Require(Enum.IsDefined(genre), $"'{genre}' is not a known genre.");
        Require(
            price > 0 && price <= BookRules.MaxPrice,
            $"Price must be greater than zero and at most {BookRules.MaxPrice}.");
        Require(
            BookRules.HasValidPriceDecimals(price),
            $"Price can have at most {BookRules.PriceDecimals} decimal places.");
        Require(
            stock >= 0 && stock <= BookRules.MaxStock,
            $"Stock must be from 0 to {BookRules.MaxStock}.");

        Genre = genre;
        Price = price;
        Stock = stock;
        Description = description;
    }

    private static void Require(bool condition, string message)
    {
        if (!condition)
        {
            throw new DomainException(message);
        }
    }
}
