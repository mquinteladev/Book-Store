using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Books;
using BookStore.Application.Features.Books.AddBook;
using BookStore.Application.Tests.TestSupport;
using BookStore.Domain.Books;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace BookStore.Application.Tests.Features.Books;

public sealed class AddBookHandlerTests : IDisposable
{
    private readonly TestDatabase _database = new();

    [Fact]
    public async Task AddBook_PersistsOpenLibraryAndStoreFields()
    {
        var command = new AddBookCommand(
            OpenLibraryKey: "/works/OL893414W",
            Title: "Dune",
            Author: "Frank Herbert",
            Isbn: "9780441013593",
            PublishedYear: 1965,
            CoverUrl: "https://covers.openlibrary.org/b/id/11481354-M.jpg",
            Genre: Genre.SciFi,
            Price: 19.99m,
            Stock: 5,
            Description: "Signed copy");

        var returned = await SendAsync(command);

        await using var context = _database.CreateContext();
        var saved = await context.Books.SingleAsync(b => b.Id == returned.Id);
        saved.OpenLibraryKey.ShouldBe("/works/OL893414W");
        saved.Title.ShouldBe("Dune");
        saved.Author.ShouldBe("Frank Herbert");
        saved.Isbn.ShouldBe("9780441013593");
        saved.PublishedYear.ShouldBe(1965);
        saved.CoverUrl.ShouldBe("https://covers.openlibrary.org/b/id/11481354-M.jpg");
        saved.Genre.ShouldBe(Genre.SciFi);
        saved.Price.ShouldBe(19.99m);
        saved.Stock.ShouldBe(5);
        saved.Description.ShouldBe("Signed copy");
    }

    [Fact]
    public async Task AddBook_WhenOpenLibraryKeyExists_ThrowsDuplicate()
    {
        await _database.AddAsync(new BookBuilder().WithOpenLibraryKey("/works/OL893414W").WithIsbn("9780441013593").Build());

        var sameWorkOtherEdition = Command(openLibraryKey: "/works/OL893414W", isbn: "9780000000002");

        await Should.ThrowAsync<DuplicateBookException>(() => SendAsync(sameWorkOtherEdition));
    }

    [Fact]
    public async Task AddBook_WhenIsbnExists_ThrowsDuplicate()
    {
        await _database.AddAsync(new BookBuilder().WithOpenLibraryKey("/works/OL893414W").WithIsbn("9780441013593").Build());

        var otherKeySameIsbn = Command(openLibraryKey: "/works/OL999W", isbn: "9780441013593");

        await Should.ThrowAsync<DuplicateBookException>(() => SendAsync(otherKeySameIsbn));
    }

    [Fact]
    public async Task AddBook_WhenDuplicateHasNoIsbn_MessageNamesOnlyTheKey()
    {
        await _database.AddAsync(new BookBuilder().WithOpenLibraryKey("/works/OL893414W").Build());

        var exception = await Should.ThrowAsync<DuplicateBookException>(
            () => SendAsync(Command(openLibraryKey: "/works/OL893414W", isbn: null)));

        exception.Message.ShouldBe("A book with Open Library key '/works/OL893414W' is already in the store.");
    }

    [Fact]
    public async Task AddBook_WhenIsbnIsNull_AllowsMultipleBooksWithoutIsbn()
    {
        await SendAsync(Command(openLibraryKey: "/works/OL1W", isbn: null));
        await SendAsync(Command(openLibraryKey: "/works/OL2W", isbn: null));

        await using var context = _database.CreateContext();
        (await context.Books.CountAsync()).ShouldBe(2);
    }

    public void Dispose() => _database.Dispose();

    private static AddBookCommand Command(string openLibraryKey, string? isbn) => new(
        openLibraryKey,
        Title: "Test Book",
        Author: "Test Author",
        isbn,
        PublishedYear: 2000,
        CoverUrl: null,
        Genre: Genre.Fiction,
        Price: 10m);

    private async Task<BookDto> SendAsync(AddBookCommand command)
    {
        await using var context = _database.CreateContext();
        var handler = new AddBookHandler(context, NullLogger<AddBookHandler>.Instance);
        return await handler.Handle(command, CancellationToken.None);
    }
}
