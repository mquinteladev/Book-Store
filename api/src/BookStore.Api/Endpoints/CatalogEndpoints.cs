using BookStore.Api.RateLimiting;
using BookStore.Application.Features.Catalog.SearchCatalog;
using MediatR;

namespace BookStore.Api.Endpoints;

public static class CatalogEndpoints
{
    public static IEndpointRouteBuilder MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        var catalog = app.MapGroup("/api/catalog").WithTags("Catalog");

        catalog.MapGet("/search", async ([AsParameters] SearchCatalogQuery query, ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(query, cancellationToken)))
            .WithSummary("Search Open Library by title, author or ISBN")
            .WithDescription(
                $"q: {SearchCatalogValidator.MinQueryLength} to {SearchCatalogValidator.MaxQueryLength} characters. " +
                "Returns the first results; alreadyInStore marks books the store already has. 503 when Open Library is unavailable.")
            .RequireRateLimiting(RateLimitingExtensions.SearchPolicy)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return app;
    }
}
