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
    public void GetBooks_AtTheLastPageAndLargestPageSize_IsAccepted()
    {
        _validator.TestValidate(new GetBooksQuery(Page: 1_000_000, PageSize: 50)).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void GetBooks_WithKnownValuesInAnyCase_IsAccepted()
    {
        var query = new GetBooksQuery(Genre: "scifi", SortBy: "PublishedYear", SortDirection: "DESC");

        _validator.TestValidate(query).ShouldNotHaveAnyValidationErrors();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1_000_001)]
    public void GetBooks_WithPageOutOfRange_IsRejected(int page)
    {
        _validator.TestValidate(new GetBooksQuery(Page: page)).ShouldHaveValidationErrorFor(x => x.Page);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(51)]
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

    [Fact]
    public void GetBooks_WithUnknownSortBy_IsRejected()
    {
        _validator.TestValidate(new GetBooksQuery(SortBy: "foo")).ShouldHaveValidationErrorFor(x => x.SortBy);
    }

    [Fact]
    public void GetBooks_WithUnknownSortDirection_IsRejected()
    {
        _validator.TestValidate(new GetBooksQuery(SortDirection: "down"))
            .ShouldHaveValidationErrorFor(x => x.SortDirection);
    }

    [Fact]
    public void GetBooks_ErrorMessages_DoNotRepeatTheValueSent()
    {
        const string Sent = "<b>sent</b>";

        var result = _validator.TestValidate(new GetBooksQuery(Genre: Sent, SortBy: Sent, SortDirection: Sent));

        result.Errors.Count.ShouldBe(3);
        result.Errors.ShouldAllBe(error => !error.ErrorMessage.Contains(Sent));
    }
}
