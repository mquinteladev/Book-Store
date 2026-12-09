using BookStore.Application.Common.Exceptions;
using BookStore.Domain.Books;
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

    public void Dispose() => _database.Dispose();
}
