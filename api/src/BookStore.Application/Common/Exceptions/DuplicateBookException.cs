namespace BookStore.Application.Common.Exceptions;

public sealed class DuplicateBookException(string message, Exception? innerException = null)
    : Exception(message, innerException);
