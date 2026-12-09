using BookStore.Domain.Books;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Application.Common.Abstractions;

/// <summary>
/// What handlers need from the database. DbContext is already a unit of work and a repository,
/// so handlers use it directly instead of a generic repository that would hide LINQ.
/// </summary>
public interface IBookStoreDbContext
{
    DbSet<Book> Books { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
