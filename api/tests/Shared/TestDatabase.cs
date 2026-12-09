using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence;
using BookStore.Infrastructure.Persistence.Interceptors;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Time.Testing;

namespace BookStore.Tests.Shared;

/// <summary>
/// A private in-memory SQLite database for one test, set up like production (audit timestamps from a fake clock).
/// The connection stays open for the test's lifetime, because SQLite drops an in-memory database when it closes.
/// </summary>
internal sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    private TestDatabase()
    {
        _connection.Open();
    }

    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 9, 10, 0, 0, TimeSpan.Zero));

    /// <summary>
    /// Schema built from the model; no migrations, no sample books.
    /// </summary>
    public static TestDatabase CreateWithSchema()
    {
        var database = new TestDatabase();
        using var context = database.CreateContext();
        context.Database.EnsureCreated();
        return database;
    }

    /// <summary>
    /// No schema at all: for tests that run the real migrations and seeding.
    /// </summary>
    public static TestDatabase CreateEmpty() => new();

    /// <summary>
    /// A fresh context each time, so a handler never sees entities another context is still tracking.
    /// </summary>
    public BookStoreDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<BookStoreDbContext>()
            .UseSqlite(_connection)
            .AddInterceptors(new AuditTimestampsInterceptor(Clock))
            .Options;

        return new BookStoreDbContext(options);
    }

    public async Task AddAsync(params Book[] books)
    {
        await using var context = CreateContext();
        context.Books.AddRange(books);
        await context.SaveChangesAsync();
    }

    public void Dispose() => _connection.Dispose();
}
