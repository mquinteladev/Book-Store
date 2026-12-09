using BookStore.Application.Features.Books.GetBookById;
using BookStore.Application.Features.Books.GetBooks;
using MediatR;

namespace BookStore.Api.Endpoints;

/// <summary>
/// HTTP surface for books. Each endpoint only binds the request and hands it to the mediator.
/// </summary>
public static class BookEndpoints
{
    public const string GetBookByIdRouteName = "GetBookById";

    public static IEndpointRouteBuilder MapBookEndpoints(this IEndpointRouteBuilder app)
    {
        var books = app.MapGroup("/api/books");

        books.MapGet("/", async ([AsParameters] GetBooksQuery query, ISender sender, CancellationToken cancellationToken) =>
            TypedResults.Ok(await sender.Send(query, cancellationToken)));

        // {id:guid}: "/api/books/abc" is a 404 (no such book), not a 400 binding error.
        books.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(new GetBookByIdQuery(id), cancellationToken)))
            .WithName(GetBookByIdRouteName);

        return app;
    }
}
