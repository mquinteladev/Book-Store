using BookStore.Application.Features.Catalog.SearchCatalog;
using FluentValidation.TestHelper;

namespace BookStore.Application.Tests.Features.Catalog;

public sealed class SearchCatalogValidatorTests
{
    private readonly SearchCatalogValidator _validator = new();

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("d")]
    [InlineData("  d  ")]
    [InlineData("56")]
    [InlineData("  du  ")]
    public void SearchCatalog_WithFewerThanThreeCharacters_IsRejected(string? q)
    {
        _validator.TestValidate(new SearchCatalogQuery(q)).ShouldHaveValidationErrorFor(x => x.Q);
    }

    [Fact]
    public void SearchCatalog_WithMoreThanHundredCharacters_IsRejected()
    {
        var q = new string('a', SearchCatalogValidator.MaxQueryLength + 1);

        _validator.TestValidate(new SearchCatalogQuery(q)).ShouldHaveValidationErrorFor(x => x.Q);
    }

    [Theory]
    [InlineData("dune\r\n[12:00:00 ERR] forged log line")]
    [InlineData("dune\u0000")]
    public void SearchCatalog_WithLineBreaksOrOtherControlCharacters_IsRejected(string q)
    {
        _validator.TestValidate(new SearchCatalogQuery(q)).ShouldHaveValidationErrorFor(x => x.Q);
    }

    [Theory]
    [InlineData("dun")]
    [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    [InlineData("9780441013593")]
    public void SearchCatalog_WithTitleAuthorOrIsbn_IsAccepted(string q)
    {
        _validator.TestValidate(new SearchCatalogQuery(q)).ShouldNotHaveAnyValidationErrors();
    }
}
