using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Books;
using BookStore.Application.Features.Books.UpdateBook;
using BookStore.Domain.Books;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Testing;

namespace BookStore.Application.Tests.Features.Books;

public sealed class UpdateBookHandlerTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();
    private readonly FakeLogger<UpdateBookHandler> _logger = new();

    [Fact]
    public async Task UpdateBook_UpdatesStoreFields()
    {
        var book = new BookBuilder().WithGenre(Genre.Fiction).WithPrice(19.99m).WithStock(5).Build();
        await _database.AddAsync(book);

        await SendAsync(new UpdateBookCommand(book.Id, Genre.SciFi, Price: 17.50m, Stock: 3, Description: "Signed copy"));

        await using var context = _database.CreateContext();
        var saved = await context.Books.SingleAsync(b => b.Id == book.Id);
        saved.Genre.ShouldBe(Genre.SciFi);
        saved.Price.ShouldBe(17.50m);
        saved.Stock.ShouldBe(3);
        saved.Description.ShouldBe("Signed copy");
    }

    [Fact]
    public async Task UpdateBook_WhenMissing_ThrowsNotFound()
    {
        var command = new UpdateBookCommand(Guid.NewGuid(), Genre.SciFi, Price: 10m, Stock: 1, Description: null);

        await Should.ThrowAsync<NotFoundException>(() => SendAsync(command));
    }

    [Fact]
    public async Task UpdateBook_LogsTheDescriptionsLength_NotItsText()
    {
        var book = new BookBuilder().WithStock(5).Build();
        await _database.AddAsync(book);

        await SendAsync(new UpdateBookCommand(book.Id, book.Genre, book.Price, book.Stock, Description: "A secret plot."));

        var changes = _logger.Collector.GetSnapshot().ShouldHaveSingleItem().GetStructuredStateValue("@Changes").ShouldNotBeNull();
        changes.ShouldContain("Description");
        changes.ShouldContain("14 characters");
        changes.ShouldNotContain("secret");
    }

    [Fact]
    public async Task UpdateBook_LogsOnlyChangedFields()
    {
        var book = new BookBuilder().WithGenre(Genre.Fiction).WithPrice(19.99m).WithStock(5).Build();
        await _database.AddAsync(book);

        await SendAsync(new UpdateBookCommand(book.Id, Genre.Fiction, Price: 17.50m, Stock: 5, Description: null));

        var record = _logger.Collector.GetSnapshot().ShouldHaveSingleItem();
        record.Level.ShouldBe(LogLevel.Information);

        var changes = record.GetStructuredStateValue("@Changes").ShouldNotBeNull();
        changes.ShouldContain("Price");
        changes.ShouldContain("19.99");
        changes.ShouldContain("17.50");
        changes.ShouldNotContain(nameof(Book.Genre));
        changes.ShouldNotContain(nameof(Book.Stock));
        changes.ShouldNotContain(nameof(Book.Description));
    }

    [Fact]
    public async Task UpdateBook_WithSameValues_LogsNothing()
    {
        var book = new BookBuilder().WithGenre(Genre.Fiction).WithPrice(19.99m).WithStock(5).Build();
        await _database.AddAsync(book);

        await SendAsync(new UpdateBookCommand(book.Id, Genre.Fiction, Price: 19.99m, Stock: 5, Description: null));

        _logger.Collector.Count.ShouldBe(0);
    }

    public void Dispose() => _database.Dispose();

    private async Task<BookDto> SendAsync(UpdateBookCommand command)
    {
        await using var context = _database.CreateContext();
        return await new UpdateBookHandler(context, _logger).Handle(command, CancellationToken.None);
    }
}
