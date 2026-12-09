using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using BookStore.Domain.Books;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BookStore.Application.Features.Books.AddBook;

public sealed class AddBookHandler(IBookStoreDbContext dbContext, ILogger<AddBookHandler> logger)
    : IRequestHandler<AddBookCommand, BookDto>
{
    public async Task<BookDto> Handle(AddBookCommand command, CancellationToken cancellationToken)
    {
        // Two adds racing past this check are still stopped by the unique indexes (see BookStoreDbContext).
        var alreadyInStore = await dbContext.Books.AnyAsync(
            DuplicateBookRule.SameBookAs(command.OpenLibraryKey, command.Isbn),
            cancellationToken);

        if (alreadyInStore)
        {
            var identity = command.Isbn is null
                ? $"Open Library key '{command.OpenLibraryKey}'"
                : $"Open Library key '{command.OpenLibraryKey}' or ISBN '{command.Isbn}'";
            throw new DuplicateBookException($"A book with {identity} is already in the store.");
        }

        var book = Book.Create(
            command.OpenLibraryKey,
            command.Title,
            command.Author,
            command.Isbn,
            command.PublishedYear,
            command.CoverUrl,
            command.Genre,
            command.Price,
            command.Stock,
            command.Description);

        dbContext.Books.Add(book);
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Book {BookId} added from {OpenLibraryKey} with genre {Genre}, price {Price}, stock {Stock}",
            book.Id,
            book.OpenLibraryKey,
            book.Genre,
            book.Price,
            book.Stock);

        return BookDto.FromBook(book);
    }
}
