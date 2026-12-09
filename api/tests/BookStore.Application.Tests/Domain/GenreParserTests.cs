using BookStore.Domain.Books;

namespace BookStore.Application.Tests.Domain;

public class GenreParserTests
{
    [Theory]
    [InlineData("SciFi")]
    [InlineData("scifi")]
    [InlineData("SCIFI")]
    public void TryParse_MatchesNameIgnoringCase(string value)
    {
        GenreParser.TryParse(value, out var genre).ShouldBeTrue();
        genre.ShouldBe(Genre.SciFi);
    }

    [Theory]
    [InlineData("999")]
    [InlineData("1")]
    [InlineData("Poetry")]
    [InlineData("")]
    [InlineData(null)]
    public void TryParse_RejectsNumbersAndUnknownNames(string? value)
    {
        GenreParser.TryParse(value, out _).ShouldBeFalse();
    }
}
