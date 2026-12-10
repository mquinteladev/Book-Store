using BookStore.Domain.Books;
using FluentValidation;

namespace BookStore.Application.Features.Catalog.SearchCatalog;

public sealed class SearchCatalogValidator : AbstractValidator<SearchCatalogQuery>
{
    // Open Library refuses shorter searches with a 422, which would otherwise reach the user as "unavailable".
    public const int MinQueryLength = 3;
    public const int MaxQueryLength = 100;

    public SearchCatalogValidator()
    {
        RuleFor(x => x.Q)
            .Must(q => q?.Trim().Length is >= MinQueryLength and <= MaxQueryLength)
            .WithMessage($"Search for {MinQueryLength} to {MaxQueryLength} characters.");

        RuleFor(x => x.Q)
            .Must(BookRules.HasNoControlCharacters)
            .WithMessage("Search text can't contain line breaks or other control characters.");
    }
}
