using BookStore.Infrastructure.Persistence;
using BookStore.Infrastructure.Persistence.Interceptors;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Time.Testing;

namespace BookStore.Infrastructure.Tests.Persistence;

/// <summary>
/// A private in-memory SQLite database for one test. The connection stays open for the test's lifetime,
/// because SQLite drops an in-memory database when its last connection closes.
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
    /// An empty database with the schema built from the model; no migrations, no seed data.
    /// </summary>
    public static TestDatabase CreateWithSchema()
    {
        var database = new TestDatabase();
        using var context = database.CreateContext();
        context.Database.EnsureCreated();
        return database;
    }

    /// <summary>
    /// A database with nothing in it, not even a schema: for tests that run the real migrations and seeding.
    /// </summary>
    public static TestDatabase CreateEmpty() => new();

    public BookStoreDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<BookStoreDbContext>()
            .UseSqlite(_connection)
            .AddInterceptors(new AuditTimestampsInterceptor(Clock))
            .Options;

        return new BookStoreDbContext(options);
    }

    public void Dispose() => _connection.Dispose();
}
