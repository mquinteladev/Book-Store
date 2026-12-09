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
            .ToListAsync(cancellationToken);

        // The same rule again, compiled to run in memory, per result on the few books the query found.
        var items = found.Items
            .Select(item => item with
            {
                AlreadyInStore = storedMatches.Any(DuplicateBookRule.SameBookAs(item.OpenLibraryKey, item.Isbn).Compile()),
            })
            .ToList();

        return found with { Items = items };
    }
}
