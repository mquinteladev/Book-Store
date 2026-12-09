using BookStore.Application.Features.Books.AddBook;
using BookStore.Application.Features.Books.DeleteBook;
using BookStore.Application.Features.Books.GetBookById;
using BookStore.Application.Features.Books.GetBooks;
using BookStore.Application.Features.Books.GetGenreCounts;
using BookStore.Application.Features.Books.UpdateBook;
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

        books.MapGet("/genres", async (ISender sender, CancellationToken cancellationToken) =>
            TypedResults.Ok(await sender.Send(new GetGenreCountsQuery(), cancellationToken)));

        // {id:guid}: "/api/books/abc" is a 404 (no such book), not a 400 binding error.
        books.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(new GetBookByIdQuery(id), cancellationToken)))
            .WithName(GetBookByIdRouteName);

        books.MapPost("/", async (AddBookCommand command, ISender sender, CancellationToken cancellationToken) =>
        {
            var book = await sender.Send(command, cancellationToken);
            return TypedResults.CreatedAtRoute(book, GetBookByIdRouteName, new { id = book.Id });
        });

        books.MapPut("/{id:guid}", async (Guid id, UpdateBookRequest body, ISender sender, CancellationToken cancellationToken) =>
            TypedResults.Ok(await sender.Send(
                new UpdateBookCommand(id, body.Genre, body.Price, body.Stock, body.Description),
                cancellationToken)));

        books.MapDelete("/{id:guid}", async (Guid id, ISender sender, CancellationToken cancellationToken) =>
        {
            await sender.Send(new DeleteBookCommand(id), cancellationToken);
            return TypedResults.NoContent();
        });

        return app;
    }
}
