using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BookStore.Application.Features.Books.DeleteBook;

public sealed class DeleteBookHandler(IBookStoreDbContext dbContext, ILogger<DeleteBookHandler> logger)
    : IRequestHandler<DeleteBookCommand>
{
    public async Task Handle(DeleteBookCommand command, CancellationToken cancellationToken)
    {
        var book = await dbContext.Books.SingleOrDefaultAsync(b => b.Id == command.Id, cancellationToken)
            ?? throw NotFoundException.ForBook(command.Id);

        dbContext.Books.Remove(book);
        await dbContext.SaveChangesAsync(cancellationToken);

        // Title and key go in the event because the row is gone; the log is the only record of what was deleted.
        logger.LogInformation("Book {BookId} deleted ({Title}, {OpenLibraryKey})", book.Id, book.Title, book.OpenLibraryKey);
    }
}
