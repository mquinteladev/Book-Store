using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Application.Tests.TestSupport;

/// <summary>
/// A private in-memory SQLite database for one test, with the schema built from the real model.
/// The connection stays open for the test's lifetime, because SQLite drops an in-memory database when it closes.
/// </summary>
public sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public TestDatabase()
    {
        _connection.Open();
        using var context = CreateContext();
        context.Database.EnsureCreated();
    }

    /// <summary>
    /// A fresh context each time, so a handler never sees entities another context is still tracking.
    /// </summary>
    public BookStoreDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<BookStoreDbContext>().UseSqlite(_connection).Options);

    public async Task AddAsync(params Book[] books)
    {
        await using var context = CreateContext();
        context.Books.AddRange(books);
        await context.SaveChangesAsync();
    }

    public void Dispose() => _connection.Dispose();
}
