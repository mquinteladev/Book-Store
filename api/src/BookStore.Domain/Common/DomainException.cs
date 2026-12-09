namespace BookStore.Domain.Common;

/// <summary>
/// Thrown when code tries to put a domain object into a meaningless state.
/// Request validation should catch bad input first, so reaching this means a validator is missing.
/// </summary>
public sealed class DomainException(string message) : Exception(message);
