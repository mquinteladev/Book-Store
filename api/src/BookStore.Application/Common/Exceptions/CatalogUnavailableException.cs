namespace BookStore.Application.Common.Exceptions;

public sealed class CatalogUnavailableException(Exception innerException)
    : Exception("The book catalog is temporarily unavailable. Please try again in a moment.", innerException);
