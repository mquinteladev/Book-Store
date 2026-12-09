using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Books.DeleteBook;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace BookStore.Application.Tests.Features.Books;

public sealed class DeleteBookHandlerTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task DeleteBook_RemovesOnlyThatBook()
    {
        var toDelete = new BookBuilder().Build();
        var toKeep = new BookBuilder().Build();
        await _database.AddAsync(toDelete, toKeep);

        await SendAsync(new DeleteBookCommand(toDelete.Id));

        await using var context = _database.CreateContext();
        (await context.Books.Select(b => b.Id).ToListAsync()).ShouldBe([toKeep.Id]);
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
