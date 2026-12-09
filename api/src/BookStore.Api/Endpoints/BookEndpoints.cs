using BookStore.Application.Features.Books.AddBook;
using BookStore.Application.Features.Books.DeleteBook;
using BookStore.Application.Features.Books.GetBookById;
using BookStore.Application.Features.Books.GetBooks;
using BookStore.Application.Features.Books.GetGenreCounts;
using BookStore.Application.Features.Books.UpdateBook;
using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Api.Endpoints;

public static class BookEndpoints
{
    public const string GetBookByIdRouteName = "GetBookById";

    private static readonly string GetBooksDescription =
        $"genre (case-insensitive): {string.Join(", ", Enum.GetNames<Genre>())}. " +
        $"sortBy: {string.Join(", ", BookSorting.SortableFields)} (default title; genre sorts by name, not list order). " +
        $"sortDirection: {string.Join(" or ", BookSorting.Directions)}. " +
        $"page: 1 to {GetBooksValidator.MaxPage}; pageSize: 1 to {GetBooksValidator.MaxPageSize} (default 10).";

    public static IEndpointRouteBuilder MapBookEndpoints(this IEndpointRouteBuilder app)
    {
        var books = app.MapGroup("/api/books").WithTags("Books");

        books.MapGet("/", async ([AsParameters] GetBooksQuery query, ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(query, cancellationToken)))
            .WithSummary("List the store's books, one page at a time")
            .WithDescription(GetBooksDescription)
            .ProducesValidationProblem();

        books.MapGet("/genres", async (ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(new GetGenreCountsQuery(), cancellationToken)))
            .WithSummary("Count books per genre, including genres with none");

        // {id:guid}: "/api/books/abc" is a 404 (no such book), not a 400 binding error.
        books.MapGet("/{id:guid}", async (Guid id, ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(new GetBookByIdQuery(id), cancellationToken)))
            .WithName(GetBookByIdRouteName)
            .WithSummary("Get one book")
            .ProducesProblem(StatusCodes.Status404NotFound);

        books.MapPost("/", async (AddBookCommand command, ISender sender, CancellationToken cancellationToken) =>
            {
                var book = await sender.Send(command, cancellationToken);
                return TypedResults.CreatedAtRoute(book, GetBookByIdRouteName, new { id = book.Id });
            })
            .WithSummary("Add a book picked from the catalog search")
            .WithDescription("Send the catalog result as it was returned, plus genre, price and optional stock and description.")
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status409Conflict);

        books.MapPut("/{id:guid}", async (Guid id, UpdateBookRequest body, ISender sender, CancellationToken cancellationToken) =>
                TypedResults.Ok(await sender.Send(
                    new UpdateBookCommand(id, body.Genre, body.Price, body.Stock, body.Description),
                    cancellationToken)))
            .WithSummary("Change a book's genre, price, stock and description")
            .WithDescription("Open Library data (title, author, ISBN, ...) can't be changed. Send every field; description may be null.")
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status404NotFound);

        books.MapDelete("/{id:guid}", async (Guid id, ISender sender, CancellationToken cancellationToken) =>
            {
                await sender.Send(new DeleteBookCommand(id), cancellationToken);
                return TypedResults.NoContent();
            })
            .WithSummary("Remove a book from the store")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }
}
