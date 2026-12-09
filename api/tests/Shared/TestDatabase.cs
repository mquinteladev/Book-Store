using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence;
using BookStore.Infrastructure.Persistence.Interceptors;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Time.Testing;

namespace BookStore.Tests.Shared;

// The connection stays open for the test's lifetime: SQLite drops an in-memory database when it closes.
internal sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    private TestDatabase()
    {
        _connection.Open();
        SqliteCollations.Register(_connection);
    }

    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 9, 10, 0, 0, TimeSpan.Zero));

    public static TestDatabase CreateWithSchema()
    {
        var database = new TestDatabase();
        using var context = database.CreateContext();
        context.Database.EnsureCreated();
        return database;
    }

    public static TestDatabase CreateWithoutSchema() => new();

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
