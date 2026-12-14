using System.Globalization;
using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence.Converters;

namespace BookStore.Infrastructure.Tests.Persistence;

public sealed class PriceInCentsConverterTests
{
    [Theory]
    [InlineData("0.01", 1)]
    [InlineData("0.29", 29)]
    [InlineData("19.99", 1999)]
    [InlineData("20", 2000)]
    [InlineData("20.00", 2000)]
    [InlineData("10000", 1_000_000)]
    public void ToCents_And_FromCents_RoundTripExactly(string price, long cents)
    {
        var value = decimal.Parse(price, CultureInfo.InvariantCulture);

        PriceInCentsConverter.ToCents(value).ShouldBe(cents);
        PriceInCentsConverter.FromCents(cents).ShouldBe(value);
    }

    [Theory]
    [InlineData("19.999")]
    [InlineData("0.001")]
    public void ToCents_WithAFractionOfACent_ThrowsInsteadOfDroppingIt(string price)
    {
        Should.Throw<InvalidOperationException>(
            () => PriceInCentsConverter.ToCents(decimal.Parse(price, CultureInfo.InvariantCulture)));
    }

    [Fact]
    public void ToCents_TooLargeForALong_Throws()
    {
        Should.Throw<OverflowException>(() => PriceInCentsConverter.ToCents(decimal.MaxValue / 10));
    }

    [Fact]
    public void ToCents_OfTheMaxPrice_IsTheDatabaseLimit()
    {
        PriceInCentsConverter.ToCents(BookRules.MaxPrice).ShouldBe(1_000_000);
    }
}
