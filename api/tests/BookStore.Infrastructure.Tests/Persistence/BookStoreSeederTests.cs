using BookStore.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Infrastructure.Tests.Persistence;

public sealed class BookStoreSeederTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithoutSchema();

    [Fact]
    public async Task Seeder_SeedsOnlyNewDatabase()
    {
        var booksAfterFirstStart = await InitializeAndCountBooksAsync();
        await DeleteAllBooksAsync();
        var booksAfterRestart = await InitializeAndCountBooksAsync();

        booksAfterFirstStart.ShouldBe(8);
        booksAfterRestart.ShouldBe(0);
    }

    public void Dispose() => _database.Dispose();

    private async Task<int> InitializeAndCountBooksAsync()
    {
        await using var context = _database.CreateContext();
        await DatabaseInitializer.InitializeAsync(context);
        return await context.Books.CountAsync();
    }

    private async Task DeleteAllBooksAsync()
    {
        await using var context = _database.CreateContext();
        context.Books.RemoveRange(context.Books);
        await context.SaveChangesAsync();
    }
}
