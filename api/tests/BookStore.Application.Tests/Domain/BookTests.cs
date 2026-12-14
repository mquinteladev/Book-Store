using System.Globalization;
using BookStore.Domain.Books;
using BookStore.Domain.Common;

namespace BookStore.Application.Tests.Domain;

public class BookTests
{
    [Fact]
    public void Create_WithValidData_SetsAllFields()
    {
        var book = Book.Create(
            openLibraryKey: "/works/OL45804W",
            title: "Dune",
            author: "Frank Herbert",
            isbn: "9780441013593",
            publishedYear: 1965,
            coverUrl: "https://covers.openlibrary.org/b/id/12345-M.jpg",
            genre: Genre.SciFi,
            price: 19.99m,
            stock: 5,
            description: "Desert planet");

        book.Id.ShouldNotBe(Guid.Empty);
        book.OpenLibraryKey.ShouldBe("/works/OL45804W");
        book.Title.ShouldBe("Dune");
        book.Author.ShouldBe("Frank Herbert");
        book.Isbn.ShouldBe("9780441013593");
        book.PublishedYear.ShouldBe(1965);
        book.CoverUrl.ShouldBe("https://covers.openlibrary.org/b/id/12345-M.jpg");
        book.Genre.ShouldBe(Genre.SciFi);
        book.Price.ShouldBe(19.99m);
        book.Stock.ShouldBe(5);
        book.Description.ShouldBe("Desert planet");
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-1")]
    [InlineData("-0.01")]
    [InlineData("10000.01")]
    [InlineData("50000")]
    public void Create_WithPriceOutOfRange_Throws(string price)
    {
        Should.Throw<DomainException>(() => CreateBook(price: Decimal(price)));
    }

    [Theory]
    [InlineData("19.999")]
    [InlineData("0.001")]
    public void Create_WithPriceOverTwoDecimals_Throws(string price)
    {
        Should.Throw<DomainException>(() => CreateBook(price: Decimal(price)));
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("19.99")]
    [InlineData("20")]
    [InlineData("20.00")]
    [InlineData("10000")]
    public void Create_WithPriceAtLimitsOrInRange_IsAllowed(string price)
    {
        var book = CreateBook(price: Decimal(price));

        book.Price.ShouldBe(Decimal(price));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(100_001)]
    public void Create_WithStockOutOfRange_Throws(int stock)
    {
        Should.Throw<DomainException>(() => CreateBook(stock: stock));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(100_000)]
    public void Create_WithStockAtLimits_IsAllowed(int stock)
    {
        var book = CreateBook(stock: stock);

        book.Stock.ShouldBe(stock);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_WithEmptyTitle_Throws(string title)
    {
        Should.Throw<DomainException>(() => CreateBook(title: title));
    }

    [Theory]
    [InlineData("", "Frank Herbert")]
    [InlineData("/works/OL45804W", " ")]
    public void Create_WithEmptyKeyOrAuthor_Throws(string openLibraryKey, string author)
    {
        Should.Throw<DomainException>(() => CreateBook(openLibraryKey: openLibraryKey, author: author));
    }

    [Fact]
    public void Create_WithUndefinedGenre_Throws()
    {
        Should.Throw<DomainException>(() => CreateBook(genre: (Genre)99));
    }

    [Fact]
    public void UpdateStoreDetails_ChangesOnlyStoreOwnedFields()
    {
        var book = CreateBook();

        book.UpdateStoreDetails(Genre.History, price: 25m, stock: 9, description: "Signed copy");

        book.Genre.ShouldBe(Genre.History);
        book.Price.ShouldBe(25m);
        book.Stock.ShouldBe(9);
        book.Description.ShouldBe("Signed copy");

        book.Title.ShouldBe("Dune");
        book.Author.ShouldBe("Frank Herbert");
        book.Isbn.ShouldBe("9780441013593");
        book.OpenLibraryKey.ShouldBe("/works/OL45804W");
    }

    [Fact]
    public void UpdateStoreDetails_WithInvalidPrice_KeepsPreviousValues()
    {
        var book = CreateBook(genre: Genre.SciFi, price: 19.99m, stock: 5);

        Should.Throw<DomainException>(() => book.UpdateStoreDetails(Genre.History, price: 0m, stock: 9, description: "Signed copy"));

        book.Genre.ShouldBe(Genre.SciFi);
        book.Price.ShouldBe(19.99m);
        book.Stock.ShouldBe(5);
        book.Description.ShouldBeNull();
    }

    // Create and update share UpdateStoreDetails; these prove an existing book can't be pushed past a limit either.
    [Theory]
    [InlineData("10000.01", 5)]
    [InlineData("19.999", 5)]
    [InlineData("19.99", 100_001)]
    public void UpdateStoreDetails_PastALimit_ThrowsAndKeepsPreviousValues(string price, int stock)
    {
        var book = CreateBook(genre: Genre.SciFi, price: 19.99m, stock: 5);

        Should.Throw<DomainException>(() => book.UpdateStoreDetails(Genre.History, Decimal(price), stock, description: null));

        book.Genre.ShouldBe(Genre.SciFi);
        book.Price.ShouldBe(19.99m);
        book.Stock.ShouldBe(5);
    }

    [Fact]
    public void UpdateStoreDetails_AtEveryUpperLimit_IsAllowed()
    {
        var book = CreateBook();

        book.UpdateStoreDetails(Genre.History, price: BookRules.MaxPrice, stock: BookRules.MaxStock, description: null);

        book.Price.ShouldBe(10_000m);
        book.Stock.ShouldBe(100_000);
    }

    // Attributes can't hold decimals, so the cases are written as text.
    private static decimal Decimal(string value) => decimal.Parse(value, CultureInfo.InvariantCulture);

    private static Book CreateBook(
        string openLibraryKey = "/works/OL45804W",
        string title = "Dune",
        string author = "Frank Herbert",
        Genre genre = Genre.SciFi,
        decimal price = 19.99m,
        int stock = 5) =>
        Book.Create(
            openLibraryKey: openLibraryKey,
            title: title,
            author: author,
            isbn: "9780441013593",
            publishedYear: 1965,
            coverUrl: null,
            genre: genre,
            price: price,
            stock: stock,
            description: null);
}
