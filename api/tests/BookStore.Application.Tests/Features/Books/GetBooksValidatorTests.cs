using BookStore.Application.Features.Books.GetBooks;
using FluentValidation.TestHelper;

namespace BookStore.Application.Tests.Features.Books;

public sealed class GetBooksValidatorTests
{
    private readonly GetBooksValidator _validator = new();

    [Fact]
    public void GetBooks_WithDefaults_IsAccepted()
    {
        _validator.TestValidate(new GetBooksQuery()).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void GetBooks_WithKnownValuesInAnyCase_IsAccepted()
    {
        var query = new GetBooksQuery(Genre: "scifi", SortBy: "PublishedYear", SortDirection: "DESC");

        _validator.TestValidate(query).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(GetBooksValidator.MaxPage + 1)]
    public void GetBooks_WithPageOutOfRange_IsRejected(int page)
    {
        _validator.TestValidate(new GetBooksQuery(Page: page)).ShouldHaveValidationErrorFor(x => x.Page);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(GetBooksValidator.MaxPageSize + 1)]
    public void GetBooks_WithPageSizeOutOfRange_IsRejected(int pageSize)
    {
        _validator.TestValidate(new GetBooksQuery(PageSize: pageSize)).ShouldHaveValidationErrorFor(x => x.PageSize);
    }

    [Theory]
    [InlineData("Poetry")]
    [InlineData("999")]
    public void GetBooks_WithUnknownGenre_IsRejected(string genre)
    {
        _validator.TestValidate(new GetBooksQuery(Genre: genre)).ShouldHaveValidationErrorFor(x => x.Genre);
    }

    [Theory]
    [InlineData("foo")]
    [InlineData("")]
    public void GetBooks_WithUnknownSortBy_IsRejected(string sortBy)
    {
        _validator.TestValidate(new GetBooksQuery(SortBy: sortBy)).ShouldHaveValidationErrorFor(x => x.SortBy);
    }

    [Fact]
    public void GetBooks_WithUnknownSortDirection_IsRejected()
    {
        _validator.TestValidate(new GetBooksQuery(SortDirection: "down"))
            .ShouldHaveValidationErrorFor(x => x.SortDirection);
    }
}
