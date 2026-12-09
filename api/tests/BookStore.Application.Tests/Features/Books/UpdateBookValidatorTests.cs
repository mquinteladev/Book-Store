using BookStore.Application.Features.Books.UpdateBook;
using BookStore.Domain.Books;
using FluentValidation.TestHelper;

namespace BookStore.Application.Tests.Features.Books;

public sealed class UpdateBookValidatorTests
{
    private static readonly UpdateBookCommand ValidCommand = new(Guid.NewGuid(), Genre.History, 19.99m, 5, "Signed copy");

    private readonly UpdateBookValidator _validator = new();

    [Fact]
    public void UpdateBook_AtEveryUpperLimit_IsAccepted()
    {
        var command = ValidCommand with { Price = 10_000m, Stock = 100_000, Description = new string('a', 4_000) };

        _validator.TestValidate(command).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void UpdateBook_WithoutDescription_IsAccepted()
    {
        _validator.TestValidate(ValidCommand with { Description = null }).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(10_000.01)]
    [InlineData(1.999)]
    public void UpdateBook_WithPriceNotPositiveOrOverMaxOrOverTwoDecimals_IsRejected(double price)
    {
        _validator.TestValidate(ValidCommand with { Price = (decimal)price }).ShouldHaveValidationErrorFor(x => x.Price);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(100_001)]
    public void UpdateBook_WithStockOutOfRange_IsRejected(int stock)
    {
        _validator.TestValidate(ValidCommand with { Stock = stock }).ShouldHaveValidationErrorFor(x => x.Stock);
    }

    [Fact]
    public void UpdateBook_WithDescriptionOver4000Characters_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Description = new string('a', 4_001) })
            .ShouldHaveValidationErrorFor(x => x.Description);
    }

    [Fact]
    public void UpdateBook_WithUndefinedGenre_IsRejected()
    {
        _validator.TestValidate(ValidCommand with { Genre = (Genre)99 }).ShouldHaveValidationErrorFor(x => x.Genre);
    }
}
