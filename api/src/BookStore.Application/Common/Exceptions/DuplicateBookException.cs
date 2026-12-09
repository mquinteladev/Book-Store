namespace BookStore.Application.Common.Exceptions;

public sealed class DuplicateBookException(string message, Exception? innerException = null)
    : Exception(message, innerException)
{
    private const string AlreadyInStore = "This book is already in the store";

    public static DuplicateBookException ForBook(string openLibraryKey, string? isbn) => new(isbn is null
        ? $"{AlreadyInStore} (Open Library key '{openLibraryKey}')."
        : $"{AlreadyInStore} (Open Library key '{openLibraryKey}' or ISBN '{isbn}').");

    public static DuplicateBookException FromUniqueIndex(Exception innerException) =>
        new($"{AlreadyInStore}.", innerException);
}
