using BookStore.Application.Common.Abstractions;
using BookStore.Application.Features.Books;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace BookStore.Application.Features.Catalog.SearchCatalog;

public sealed class SearchCatalogHandler(IBookCatalog catalog, IBookStoreDbContext dbContext)
    : IRequestHandler<SearchCatalogQuery, CatalogSearchResult>
{
    public async Task<CatalogSearchResult> Handle(SearchCatalogQuery query, CancellationToken cancellationToken)
    {
        var found = await catalog.SearchAsync(query.Q!.Trim(), cancellationToken);

        var keys = found.Items.Select(item => item.OpenLibraryKey).ToList();
        var isbns = found.Items.Where(item => item.Isbn is not null).Select(item => item.Isbn!).ToList();
        var storedMatches = await dbContext.Books
            .AsNoTracking()
            .Where(DuplicateBookRule.SameBookAsAny(keys, isbns))
            .Select(book => new { book.OpenLibraryKey, book.Isbn })
            .ToListAsync(cancellationToken);

        // Same rule as DuplicateBookRule.SameBookAs: same work key, or same ISBN when both have one.
        var storedKeys = storedMatches.Select(book => book.OpenLibraryKey).ToHashSet();
        var storedIsbns = storedMatches.Where(book => book.Isbn is not null).Select(book => book.Isbn!).ToHashSet();

        var items = found.Items
            .Select(item => item with
            {
                AlreadyInStore = storedKeys.Contains(item.OpenLibraryKey) || (item.Isbn is not null && storedIsbns.Contains(item.Isbn)),
            })
            .ToList();

        return found with { Items = items };
    }
}
