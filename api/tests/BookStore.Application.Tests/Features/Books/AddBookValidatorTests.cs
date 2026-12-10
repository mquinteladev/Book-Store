using BookStore.Application.Features.Books.AddBook;
using BookStore.Domain.Books;
using FluentValidation.TestHelper;
using Microsoft.Extensions.Time.Testing;

namespace BookStore.Application.Tests.Features.Books;

public sealed class AddBookValidatorTests
{
    private static readonly AddBookCommand ValidCommand = new()
    {
        OpenLibraryKey = "/works/OL45804W",
        Title = "Dune",
        Author = "Frank Herbert",
        Isbn = "9780441013593",
        PublishedYear = 1965,
        CoverUrl = "https://covers.openlibrary.org/b/id/12345-M.jpg",
        Genre = Genre.SciFi,
        Price = 19.99m,
        Stock = 5,
    };

    private readonly AddBookValidator _validator =
        new(new FakeTimeProvider(new DateTimeOffset(2026, 12, 9, 10, 0, 0, TimeSpan.Zero)));

    [Fact]
    public void AddBook_WithValidCatalogResult_IsAccepted()
    {
        _validator.TestValidate(ValidCommand).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void AddBook_WithOnlyRequiredFields_IsAccepted()
    {
        var command = ValidCommand with { Isbn = null, PublishedYear = null, CoverUrl = null, Stock = 0 };

        _validator.TestValidate(command).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void AddBook_WithEmptyTitle_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Title = " " }).ShouldHaveValidationErrorFor(x => x.Title);
    }

    [Fact]
    public void AddBook_WithEmptyAuthor_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Author = " " }).ShouldHaveValidationErrorFor(x => x.Author);
    }

    [Fact]
    public void AddBook_AtEveryUpperLimit_IsAccepted()
    {
        var command = ValidCommand with
        {
            Title = new string('t', 300),
            Author = new string('a', 300),
            Description = new string('d', 4_000),
            PublishedYear = 2027,
        };

        _validator.TestValidate(command).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void AddBook_WithTitleOver300Characters_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Title = new string('t', 301) }).ShouldHaveValidationErrorFor(x => x.Title);
    }

    [Fact]
    public void AddBook_WithAuthorOver300Characters_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Author = new string('a', 301) }).ShouldHaveValidationErrorFor(x => x.Author);
    }

    [Fact]
    public void AddBook_WithDescriptionOver4000Characters_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Description = new string('d', 4_001) })
            .ShouldHaveValidationErrorFor(x => x.Description);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2026)]
    public void AddBook_WithPublishedYearFromZeroToThisYear_IsAccepted(int year)
    {
        _validator.TestValidate(ValidCommand with { PublishedYear = year }).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData("OL45804W")]
    [InlineData("/books/OL45804M")]
    [InlineData("/works/45804")]
    [InlineData("/works/OL45804W\n")]
    public void AddBook_WithMalformedOpenLibraryKey_IsRejected(string key)
    {
        _validator.TestValidate(ValidCommand with { OpenLibraryKey = key })
            .ShouldHaveValidationErrorFor(x => x.OpenLibraryKey);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(10.001)]
    [InlineData(10_000.01)]
    public void AddBook_WithPriceNotPositiveOrOverTwoDecimalsOrOverMax_IsRejected(double price)
    {
        _validator.TestValidate(ValidCommand with { Price = (decimal)price })
            .ShouldHaveValidationErrorFor(x => x.Price);
    }

    [Fact]
    public void AddBook_WithPriceAtMax_IsAccepted()
    {
        _validator.TestValidate(ValidCommand with { Price = BookRules.MaxPrice }).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(BookRules.MaxStock + 1)]
    public void AddBook_WithStockOutOfRange_IsRejected(int stock)
    {
        _validator.TestValidate(ValidCommand with { Stock = stock }).ShouldHaveValidationErrorFor(x => x.Stock);
    }

    [Theory]
    [InlineData("https://example.com/cover.jpg")]
    [InlineData("http://covers.openlibrary.org/b/id/1-M.jpg")]
    public void AddBook_WithCoverUrlOutsideOpenLibraryCovers_IsRejected(string coverUrl)
    {
        _validator.TestValidate(ValidCommand with { CoverUrl = coverUrl }).ShouldHaveValidationErrorFor(x => x.CoverUrl);
    }

    [Theory]
    [InlineData(2028)]
    [InlineData(-1)]
    public void AddBook_WithPublishedYearBeforeZeroOrAfterNextYear_IsRejected(int year)
    {
        _validator.TestValidate(ValidCommand with { PublishedYear = year })
            .ShouldHaveValidationErrorFor(x => x.PublishedYear);
    }

    [Fact]
    public void AddBook_WithMalformedIsbn_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Isbn = "978-0441013593" }).ShouldHaveValidationErrorFor(x => x.Isbn);
    }

    [Fact]
    public void AddBook_WithAWorkKeyOfTooManyDigits_IsRejected()
    {
        var command = ValidCommand with { OpenLibraryKey = "/works/OL" + new string('1', 13) + "W" };

        _validator.TestValidate(command).ShouldHaveValidationErrorFor(x => x.OpenLibraryKey);
    }

    [Fact]
    public void AddBook_WithAnOverlongCoverUrl_IsRejected()
    {
        var command = ValidCommand with { CoverUrl = BookRules.OpenLibraryCoversBaseUrl + new string('x', 200) };

        _validator.TestValidate(command).ShouldHaveValidationErrorFor(x => x.CoverUrl);
    }

    [Theory]
    [InlineData("Dune\n[10:00:00 INF] fake line")]
    [InlineData("Dune\r")]
    [InlineData("Dune\u0007")]
    public void AddBook_WithAControlCharacterInTitleOrAuthor_IsRejected(string text)
    {
        _validator.TestValidate(ValidCommand with { Title = text }).ShouldHaveValidationErrorFor(x => x.Title);
        _validator.TestValidate(ValidCommand with { Author = text }).ShouldHaveValidationErrorFor(x => x.Author);
    }
}
