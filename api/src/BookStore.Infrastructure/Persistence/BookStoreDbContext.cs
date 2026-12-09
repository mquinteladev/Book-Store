using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using BookStore.Domain.Books;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Infrastructure.Persistence;

public sealed class BookStoreDbContext(DbContextOptions<BookStoreDbContext> options) : DbContext(options), IBookStoreDbContext
{
    // SQLITE_CONSTRAINT_UNIQUE. The plain code 19 also covers NOT NULL / CHECK failures, which are bugs and must stay 500.
    private const int SqliteUniqueConstraintFailed = 2067;

    public DbSet<Book> Books => Set<Book>();

    public override async Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        try
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is SqliteException { SqliteExtendedErrorCode: SqliteUniqueConstraintFailed })
        {
            // Two adds of the same book can both pass the handler's duplicate check; the unique index stops the second one.
            throw new DuplicateBookException("A book with the same Open Library key or ISBN already exists.", exception);
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(BookStoreDbContext).Assembly);
}
