using BookStore.Domain.Books;
using FluentValidation;

namespace BookStore.Application.Features.Books;

/// <summary>
/// Rules for the fields the store owns, shared by adding and updating a book.
/// </summary>
internal static class StoreFieldRules
{
    public static IRuleBuilderOptions<T, decimal> ValidPrice<T>(this IRuleBuilder<T, decimal> rule) => rule
        .GreaterThan(0)
        .LessThanOrEqualTo(BookRules.MaxPrice)
        .Must(price => decimal.Round(price, BookRules.PriceDecimals) == price)
        .WithMessage($"'{{PropertyName}}' can have at most {BookRules.PriceDecimals} decimal places.");

    public static IRuleBuilderOptions<T, int> ValidStock<T>(this IRuleBuilder<T, int> rule) =>
        rule.InclusiveBetween(0, BookRules.MaxStock);

    public static IRuleBuilderOptions<T, string?> ValidDescription<T>(this IRuleBuilder<T, string?> rule) =>
        rule.MaximumLength(BookRules.MaxDescriptionLength);
}
