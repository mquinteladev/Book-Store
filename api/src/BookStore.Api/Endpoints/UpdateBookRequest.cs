using BookStore.Domain.Books;

namespace BookStore.Api.Endpoints;

/// <summary>
/// PUT body. The id comes from the route, so it is not part of the body.
/// </summary>
public sealed record UpdateBookRequest(Genre Genre, decimal Price, int Stock, string? Description);
