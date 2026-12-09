using BookStore.Domain.Books;
using FluentValidation;

namespace BookStore.Application.Features.Books.GetBooks;

public sealed class GetBooksValidator : AbstractValidator<GetBooksQuery>
{
    // Keeps (page - 1) * pageSize far below int.MaxValue.
    public const int MaxPage = 1_000_000;
    public const int MaxPageSize = 50;

    public GetBooksValidator()
    {
        RuleFor(x => x.Genre)
            .Must(genre => GenreParser.TryParse(genre, out _))
            .When(x => !string.IsNullOrWhiteSpace(x.Genre))
            .WithMessage("'{PropertyValue}' is not a valid genre.");

        RuleFor(x => x.Page).InclusiveBetween(1, MaxPage);
        RuleFor(x => x.PageSize).InclusiveBetween(1, MaxPageSize);

        RuleFor(x => x.SortBy)
            .Must(sortBy => BookSorting.SortableFields.Contains(sortBy, StringComparer.OrdinalIgnoreCase))
            .When(x => !string.IsNullOrWhiteSpace(x.SortBy))
            .WithMessage($"'{{PropertyValue}}' is not sortable. Use one of: {string.Join(", ", BookSorting.SortableFields)}.");

        RuleFor(x => x.SortDirection)
            .Must(direction => BookSorting.Directions.Contains(direction, StringComparer.OrdinalIgnoreCase))
            .When(x => !string.IsNullOrWhiteSpace(x.SortDirection))
            .WithMessage($"'{{PropertyValue}}' is not a sort direction. Use {string.Join(" or ", BookSorting.Directions)}.");
    }
}
