using BookStore.Application.Features.Catalog.SearchCatalog;
using MediatR;

namespace BookStore.Api.Endpoints;

public static class CatalogEndpoints
{
    public static IEndpointRouteBuilder MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        var catalog = app.MapGroup("/api/catalog");

        catalog.MapGet("/search", async ([AsParameters] SearchCatalogQuery query, ISender sender, CancellationToken cancellationToken) =>
            TypedResults.Ok(await sender.Send(query, cancellationToken)));

        return app;
    }
}
