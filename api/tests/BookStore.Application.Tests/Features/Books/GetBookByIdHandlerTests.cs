using BookStore.Application.Common.Exceptions;
using BookStore.Application.Features.Books;
using BookStore.Application.Features.Books.GetBookById;

namespace BookStore.Application.Tests.Features.Books;

public sealed class GetBookByIdHandlerTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task GetBookById_WhenFound_ReturnsThatBook()
    {
        var dune = new BookBuilder().WithTitle("Dune").Build();
        await _database.AddAsync(dune, new BookBuilder().WithTitle("The Hobbit").Build());

        var result = await SendAsync(new GetBookByIdQuery(dune.Id));

        result.Id.ShouldBe(dune.Id);
        result.Title.ShouldBe("Dune");
    }

    [Fact]
    public async Task GetBookById_WhenMissing_ThrowsNotFound()
    {
        await Should.ThrowAsync<NotFoundException>(() => SendAsync(new GetBookByIdQuery(Guid.NewGuid())));
    }

    public void Dispose() => _database.Dispose();

    private async Task<BookDto> SendAsync(GetBookByIdQuery query)
    {
        await using var context = _database.CreateContext();
        return await new GetBookByIdHandler(context).Handle(query, CancellationToken.None);
    }
}
