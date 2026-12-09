namespace BookStore.Application.Features.Books.UpdateBook;

/// <summary>
/// One field's old and new value, as written to the "Book updated" log event.
/// </summary>
public sealed record FieldChange(object? From, object? To);
