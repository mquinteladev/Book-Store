using BookStore.Domain.Books;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Application.Common.Abstractions;

/// <summary>
/// DbContext is already a unit of work and repository, so there is no generic repository on top.
/// </summary>
public interface IBookStoreDbContext
{
    DbSet<Book> Books { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
