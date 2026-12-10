using BookStore.Domain.Books;
using FluentValidation;

namespace BookStore.Application.Features.Books.AddBook;

public sealed class AddBookValidator : AbstractValidator<AddBookCommand>
{
    private const string NoControlCharactersMessage =
        "'{PropertyName}' can't contain line breaks or other control characters.";

    public AddBookValidator(TimeProvider timeProvider)
    {
        RuleFor(x => x.OpenLibraryKey)
            .NotEmpty()
            .Must(key => key is not null && BookRules.IsOpenLibraryWorkKey(key))
            .WithMessage("'{PropertyName}' must be an Open Library work key such as '/works/OL45804W'.");

        RuleFor(x => x.Title)
            .NotEmpty()
            .MaximumLength(BookRules.MaxTitleLength)
            .Must(BookRules.HasNoControlCharacters)
            .WithMessage(NoControlCharactersMessage);

        RuleFor(x => x.Author)
            .NotEmpty()
            .MaximumLength(BookRules.MaxAuthorLength)
            .Must(BookRules.HasNoControlCharacters)
            .WithMessage(NoControlCharactersMessage);

        RuleFor(x => x.Isbn)
            .Must(isbn => isbn is null || BookRules.IsValidIsbn(isbn))
            .WithMessage("'{PropertyName}' must be 13 digits, or 10 digits where the last may be 'X'.");

        RuleFor(x => x.PublishedYear)
            .Must(year => year is null || BookRules.IsValidPublishedYear(year.Value, timeProvider.GetUtcNow().Year))
            .WithMessage("'{PropertyName}' must be between 0 and next year.");

        RuleFor(x => x.CoverUrl)
            .MaximumLength(BookRules.MaxCoverUrlLength)
            .Must(url => url is null || url.StartsWith(BookRules.OpenLibraryCoversBaseUrl, StringComparison.Ordinal))
            .WithMessage($"'{{PropertyName}}' must start with {BookRules.OpenLibraryCoversBaseUrl}");

        RuleFor(x => x.Genre).IsInEnum();
        RuleFor(x => x.Price).ValidPrice();
        RuleFor(x => x.Stock).ValidStock();
        RuleFor(x => x.Description).ValidDescription();
    }
}
