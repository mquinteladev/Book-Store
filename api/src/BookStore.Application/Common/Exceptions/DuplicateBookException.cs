namespace BookStore.Application.Common.Exceptions;

/// <summary>
/// The book is already in the store: same Open Library key, or same ISBN.
/// </summary>
public sealed class DuplicateBookException(string message, Exception? innerException = null)
    : Exception(message, innerException);
