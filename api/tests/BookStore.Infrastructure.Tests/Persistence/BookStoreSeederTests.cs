using BookStore.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Infrastructure.Tests.Persistence;

public sealed class BookStoreSeederTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateEmpty();

    [Fact]
    public async Task Seeder_SeedsOnlyNewDatabase()
    {
        // First start: a new database gets the samples.
        await using (var context = _database.CreateContext())
        {
            await DatabaseInitializer.InitializeAsync(context);
            (await context.Books.CountAsync()).ShouldBe(8);

            // The user deletes every book.
            context.Books.RemoveRange(context.Books);
            await context.SaveChangesAsync();
        }

        // Restart: the database already exists, so the empty store stays empty.
        await using (var context = _database.CreateContext())
        {
            await DatabaseInitializer.InitializeAsync(context);
            (await context.Books.CountAsync()).ShouldBe(0);
        }
    }

    public void Dispose() => _database.Dispose();
}
