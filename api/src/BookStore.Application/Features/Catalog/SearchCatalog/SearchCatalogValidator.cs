using FluentValidation;

namespace BookStore.Application.Features.Catalog.SearchCatalog;

public sealed class SearchCatalogValidator : AbstractValidator<SearchCatalogQuery>
{
    public const int MinQueryLength = 2;
    public const int MaxQueryLength = 100;

    public SearchCatalogValidator()
    {
        RuleFor(x => x.Q)
            .Must(q => q?.Trim().Length is >= MinQueryLength and <= MaxQueryLength)
            .WithMessage($"Search for {MinQueryLength} to {MaxQueryLength} characters.");

        // The query is logged, so a line break in it could forge a log line.
        RuleFor(x => x.Q)
            .Must(q => q is null || !q.Any(char.IsControl))
            .WithMessage("Search text can't contain line breaks or other control characters.");
    }
}
