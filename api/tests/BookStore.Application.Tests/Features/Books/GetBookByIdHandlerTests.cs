using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Books.GetBookById;
using BookStore.Application.Tests.TestSupport;

namespace BookStore.Application.Tests.Features.Books;

public sealed class GetBookByIdHandlerTests : IDisposable
{
    private readonly TestDatabase _database = new();

    [Fact]
    public async Task GetBookById_WhenMissing_ThrowsNotFound()
    {
        await using var context = _database.CreateContext();
        var handler = new GetBookByIdHandler(context);

        await Should.ThrowAsync<NotFoundException>(() => handler.Handle(new GetBookByIdQuery(Guid.NewGuid()), CancellationToken.None));
    }

    public void Dispose() => _database.Dispose();
}
