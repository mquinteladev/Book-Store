namespace BookStore.Application.Common.Exceptions;

public sealed class NotFoundException(string message) : Exception(message)
{
    public static NotFoundException ForBook(Guid id) => new($"Book '{id}' was not found.");
}
