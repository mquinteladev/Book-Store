using System.Globalization;
using BookStore.Domain.Books;

namespace BookStore.Application.Tests.Domain;

public class BookRulesTests
{
    [Theory]
    [InlineData("9780441013593", true)]
    [InlineData("044101359X", true)]
    [InlineData("0441013597", true)]
    [InlineData("044101359x", false)]
    [InlineData("978044101359", false)]
    [InlineData("97804410135X3", false)]
    [InlineData("978-0441013593", false)]
    [InlineData("", false)]
    public void IsValidIsbn_AcceptsOnlyIsbn10AndIsbn13Shapes(string isbn, bool expected)
    {
        BookRules.IsValidIsbn(isbn).ShouldBe(expected);
    }

    [Theory]
    [InlineData("19.99", true)]
    [InlineData("20", true)]
    [InlineData("20.00", true)]
    [InlineData("0.01", true)]
    [InlineData("19.990", true)]
    [InlineData("19.999", false)]
    [InlineData("0.001", false)]
    [InlineData("-19.995", false)]
    public void HasValidPriceDecimals_AllowsWholeCentsOnly(string price, bool expected)
    {
        BookRules.HasValidPriceDecimals(decimal.Parse(price, CultureInfo.InvariantCulture)).ShouldBe(expected);
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(1965, true)]
    [InlineData(2026, true)]
    [InlineData(2027, true)]
    [InlineData(2028, false)]
    [InlineData(-1, false)]
    public void IsValidPublishedYear_AllowsZeroUpToNextYear(int year, bool expected)
    {
        BookRules.IsValidPublishedYear(year, currentYear: 2026).ShouldBe(expected);
    }
}
