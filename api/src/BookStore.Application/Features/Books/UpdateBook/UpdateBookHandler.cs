using BookStore.Application.Common.Abstractions;
using BookStore.Application.Common.Exceptions;
using BookStore.Domain.Books;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BookStore.Application.Features.Books.UpdateBook;

public sealed class UpdateBookHandler(IBookStoreDbContext dbContext, ILogger<UpdateBookHandler> logger)
    : IRequestHandler<UpdateBookCommand, BookDto>
{
    public async Task<BookDto> Handle(UpdateBookCommand command, CancellationToken cancellationToken)
    {
        var book = await dbContext.Books.SingleOrDefaultAsync(b => b.Id == command.Id, cancellationToken)
            ?? throw NotFoundException.ForBook(command.Id);

        var before = (book.Genre, book.Price, book.Stock, book.Description);

        book.UpdateStoreDetails(command.Genre, command.Price, command.Stock, command.Description);
        await dbContext.SaveChangesAsync(cancellationToken);

        var changes = new Dictionary<string, FieldChange>();
        AddIfChanged(changes, nameof(Book.Genre), before.Genre, book.Genre);
        AddIfChanged(changes, nameof(Book.Price), before.Price, book.Price);
        AddIfChanged(changes, nameof(Book.Stock), before.Stock, book.Stock);
        AddIfChanged(changes, nameof(Book.Description), before.Description, book.Description);

        // Saving identical values changes nothing (EF sees no modified property), so there is nothing to record.
        if (changes.Count > 0)
        {
            logger.LogInformation("Book {BookId} updated: {@Changes}", book.Id, changes);
        }

        return BookDto.FromBook(book);
    }

    private static void AddIfChanged<T>(Dictionary<string, FieldChange> changes, string field, T from, T to)
    {
        if (!EqualityComparer<T>.Default.Equals(from, to))
        {
            changes[field] = new FieldChange(from, to);
        }
    }
}
