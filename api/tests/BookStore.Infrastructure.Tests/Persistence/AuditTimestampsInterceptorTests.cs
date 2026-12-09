using BookStore.Domain.Books;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Infrastructure.Tests.Persistence;

public sealed class AuditTimestampsInterceptorTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task Insert_SetsCreatedAndUpdatedToNow()
    {
        var now = _database.Clock.GetUtcNow().UtcDateTime;
        var book = new BookBuilder().Build();

        await using (var context = _database.CreateContext())
        {
            context.Books.Add(book);
            await context.SaveChangesAsync();
        }

        var saved = await LoadAsync(book.Id);
        saved.CreatedAtUtc.ShouldBe(now);
        saved.UpdatedAtUtc.ShouldBe(now);
    }

    [Fact]
    public async Task Update_ChangesUpdatedAtOnly_KeepsCreatedAt()
    {
        var createdAt = _database.Clock.GetUtcNow().UtcDateTime;
        var book = new BookBuilder().Build();
        await using (var context = _database.CreateContext())
        {
            context.Books.Add(book);
            await context.SaveChangesAsync();
        }

        _database.Clock.Advance(TimeSpan.FromHours(1));
        var updatedAt = _database.Clock.GetUtcNow().UtcDateTime;
        await using (var context = _database.CreateContext())
        {
            var loaded = await context.Books.SingleAsync(b => b.Id == book.Id);
            loaded.UpdateStoreDetails(Genre.History, price: 12m, stock: 3, description: null);
            await context.SaveChangesAsync();
        }

        var saved = await LoadAsync(book.Id);
        saved.CreatedAtUtc.ShouldBe(createdAt);
        saved.UpdatedAtUtc.ShouldBe(updatedAt);
    }

    [Fact]
    public async Task Update_WithoutChanges_KeepsUpdatedAt()
    {
        var createdAt = _database.Clock.GetUtcNow().UtcDateTime;
        var book = new BookBuilder().Build();
        await using (var context = _database.CreateContext())
        {
            context.Books.Add(book);
            await context.SaveChangesAsync();
        }

        _database.Clock.Advance(TimeSpan.FromHours(1));
        await using (var context = _database.CreateContext())
        {
            var loaded = await context.Books.SingleAsync(b => b.Id == book.Id);
            loaded.UpdateStoreDetails(loaded.Genre, loaded.Price, loaded.Stock, loaded.Description);
            await context.SaveChangesAsync();
        }

        var saved = await LoadAsync(book.Id);
        saved.UpdatedAtUtc.ShouldBe(createdAt);
    }

    public void Dispose() => _database.Dispose();

    private async Task<Book> LoadAsync(Guid id)
    {
        await using var context = _database.CreateContext();
        return await context.Books.AsNoTracking().SingleAsync(b => b.Id == id);
    }
}
