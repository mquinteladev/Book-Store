using BookStore.Application.Common.Exceptions;
using BookStore.Domain.Books;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Infrastructure.Tests.Persistence;

public sealed class BookStoreDbContextTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task SaveChanges_WhenSameBookIsSavedTwiceAtOnce_ThrowsDuplicate()
    {
        await using (var context = _database.CreateContext())
        {
            context.Books.Add(new BookBuilder().WithOpenLibraryKey("/works/OL1W").Build());
            await context.SaveChangesAsync();
        }

        // A separate context, like a second request that passed the duplicate check at the same time.
        await using var raceContext = _database.CreateContext();
        raceContext.Books.Add(new BookBuilder().WithOpenLibraryKey("/works/OL1W").Build());

        await Should.ThrowAsync<DuplicateBookException>(() => raceContext.SaveChangesAsync());
    }

    [Fact]
    public async Task SaveChanges_OnOtherDatabaseError_KeepsTheOriginalError()
    {
        await using var context = _database.CreateContext();
        var book = new BookBuilder().Build();
        context.Books.Add(book);

        // Breaks the NOT NULL constraint on Title, which only a bug could do.
        context.Entry(book).Property(nameof(Book.Title)).CurrentValue = null;

        var exception = await Should.ThrowAsync<DbUpdateException>(() => context.SaveChangesAsync());
        exception.ShouldNotBeOfType<DuplicateBookException>();
    }

    [Fact]
    public async Task SaveChanges_StoresThePriceAsWholeCents()
    {
        var book = new BookBuilder().WithPrice(19.99m).Build();
        await _database.AddAsync(book);

        await using var context = _database.CreateContext();
        var stored = await context.Database
            .SqlQuery<string>($"""SELECT typeof("Price") || ':' || "Price" AS "Value" FROM "Books" WHERE "Id" = {book.Id}""")
            .SingleAsync();
        var loaded = await context.Books.SingleAsync(b => b.Id == book.Id);

        stored.ShouldBe("integer:1999");
        loaded.Price.ShouldBe(19.99m);
    }

    // Forced past the entity through the change tracker, like a bug would: the CHECK constraints still refuse it.
    [Theory]
    [InlineData(nameof(Book.Price), -1)]
    [InlineData(nameof(Book.Price), 10_000.01)]
    [InlineData(nameof(Book.Stock), -1)]
    [InlineData(nameof(Book.Stock), 100_001)]
    public async Task SaveChanges_PastACheckConstraint_KeepsTheOriginalError(string property, double value)
    {
        await using var context = _database.CreateContext();
        var book = new BookBuilder().Build();
        context.Books.Add(book);
        context.Entry(book).Property(property).CurrentValue =
            property == nameof(Book.Price) ? (decimal)value : (object)(int)value;

        var exception = await Should.ThrowAsync<DbUpdateException>(() => context.SaveChangesAsync());
        exception.ShouldNotBeOfType<DuplicateBookException>();
        exception.InnerException!.Message.ShouldContain($"CK_Books_{property}");
    }

    [Theory]
    [InlineData("""UPDATE "Books" SET "Price" = -500""")]
    [InlineData("""UPDATE "Books" SET "Stock" = -1""")]
    public async Task ManualSqlEdit_PastACheckConstraint_IsRefused(string sql)
    {
        await _database.AddAsync(new BookBuilder().Build());
        await using var context = _database.CreateContext();

        var exception = await Should.ThrowAsync<SqliteException>(() => context.Database.ExecuteSqlRawAsync(sql));
        exception.Message.ShouldContain("CHECK constraint failed");
    }

    public void Dispose() => _database.Dispose();
}
