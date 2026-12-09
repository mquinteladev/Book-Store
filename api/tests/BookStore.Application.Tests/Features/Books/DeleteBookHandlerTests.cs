using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Books.DeleteBook;
using BookStore.Application.Tests.TestSupport;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace BookStore.Application.Tests.Features.Books;

public sealed class DeleteBookHandlerTests : IDisposable
{
    private readonly TestDatabase _database = new();

    [Fact]
    public async Task DeleteBook_RemovesBook()
    {
        var book = new BookBuilder().Build();
        await _database.AddAsync(book);

        await SendAsync(new DeleteBookCommand(book.Id));

        await using var context = _database.CreateContext();
        (await context.Books.AnyAsync(b => b.Id == book.Id)).ShouldBeFalse();
    }

    [Fact]
    public async Task DeleteBook_WhenMissing_ThrowsNotFound()
    {
        await Should.ThrowAsync<NotFoundException>(() => SendAsync(new DeleteBookCommand(Guid.NewGuid())));
    }

    public void Dispose() => _database.Dispose();

    private async Task SendAsync(DeleteBookCommand command)
    {
        await using var context = _database.CreateContext();
        await new DeleteBookHandler(context, NullLogger<DeleteBookHandler>.Instance).Handle(command, CancellationToken.None);
    }
}
