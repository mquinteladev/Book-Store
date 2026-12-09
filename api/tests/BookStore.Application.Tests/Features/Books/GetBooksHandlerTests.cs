using BookStore.Application.Common.Paging;
using BookStore.Application.Features.Books;
using BookStore.Application.Features.Books.GetBooks;
using BookStore.Domain.Books;

namespace BookStore.Application.Tests.Features.Books;

public sealed class GetBooksHandlerTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task GetBooks_FiltersByGenre()
    {
        await _database.AddAsync(
            new BookBuilder().WithTitle("Dune").WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithTitle("The Hobbit").WithGenre(Genre.Fantasy).Build());

        var result = await SendAsync(new GetBooksQuery(Genre: "scifi"));

        result.Items.Select(b => b.Title).ShouldBe(["Dune"]);
    }

    [Fact]
    public async Task GetBooks_WithoutGenre_ReturnsAll()
    {
        await _database.AddAsync(
            new BookBuilder().WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithGenre(Genre.Fantasy).Build());

        var result = await SendAsync(new GetBooksQuery());

        result.Items.Count.ShouldBe(2);
    }

    [Fact]
    public async Task GetBooks_FilteredByGenre_CountsOnlyMatchingBooks()
    {
        await _database.AddAsync(
            new BookBuilder().WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithGenre(Genre.Fantasy).Build());

        var result = await SendAsync(new GetBooksQuery(Genre: "scifi", PageSize: 1));

        result.TotalCount.ShouldBe(2);
    }

    [Fact]
    public async Task GetBooks_PagePastTheEnd_ReturnsNoBooksButTheTotal()
    {
        await _database.AddAsync(new BookBuilder().Build(), new BookBuilder().Build());

        var result = await SendAsync(new GetBooksQuery(Page: 3, PageSize: 2));

        result.Items.ShouldBeEmpty();
        result.TotalCount.ShouldBe(2);
    }

    [Fact]
    public async Task GetBooks_WithoutSortBy_SortsByTitle()
    {
        await _database.AddAsync(
            new BookBuilder().WithTitle("Charlie").Build(),
            new BookBuilder().WithTitle("Alpha").Build(),
            new BookBuilder().WithTitle("Bravo").Build());

        var result = await SendAsync(new GetBooksQuery());

        result.Items.Select(b => b.Title).ShouldBe(["Alpha", "Bravo", "Charlie"]);
    }

    [Fact]
    public async Task GetBooks_ReturnsRequestedPage_AndTotalCount()
    {
        await _database.AddAsync(
            new BookBuilder().WithTitle("E").Build(),
            new BookBuilder().WithTitle("C").Build(),
            new BookBuilder().WithTitle("A").Build(),
            new BookBuilder().WithTitle("D").Build(),
            new BookBuilder().WithTitle("B").Build());

        var result = await SendAsync(new GetBooksQuery(Page: 2, PageSize: 2, SortBy: "title"));

        result.Items.Select(b => b.Title).ShouldBe(["C", "D"]);
        result.Page.ShouldBe(2);
        result.PageSize.ShouldBe(2);
        result.TotalCount.ShouldBe(5);
    }

    [Fact]
    public async Task GetBooks_SortsPriceAsNumber_NotAsText()
    {
        await AddThreeBooksOrderedDifferentlyPerFieldAsync();

        var result = await SendAsync(new GetBooksQuery(SortBy: "price", SortDirection: "desc"));

        result.Items.Select(b => b.Price).ShouldBe([100m, 25m, 9.99m]);
    }

    [Fact]
    public async Task GetBooks_SortsGenreByName()
    {
        await _database.AddAsync(
            new BookBuilder().WithGenre(Genre.SciFi).Build(),
            new BookBuilder().WithGenre(Genre.History).Build(),
            new BookBuilder().WithGenre(Genre.Fantasy).Build());

        var result = await SendAsync(new GetBooksQuery(SortBy: "genre"));

        result.Items.Select(b => b.Genre).ShouldBe([Genre.Fantasy, Genre.History, Genre.SciFi]);
    }

    [Theory]
    [InlineData("title", new[] { "Alpha", "Bravo", "Charlie" })]
    [InlineData("author", new[] { "Bravo", "Charlie", "Alpha" })]
    [InlineData("PublishedYear", new[] { "Bravo", "Alpha", "Charlie" })]
    [InlineData("price", new[] { "Bravo", "Charlie", "Alpha" })]
    [InlineData("stock", new[] { "Charlie", "Alpha", "Bravo" })]
    public async Task GetBooks_SortsAscendingByEachField(string sortBy, string[] expectedTitles)
    {
        await AddThreeBooksOrderedDifferentlyPerFieldAsync();

        var result = await SendAsync(new GetBooksQuery(SortBy: sortBy));

        result.Items.Select(b => b.Title).ShouldBe(expectedTitles);
    }

    [Fact]
    public async Task GetBooks_SortsByTitle_CaseInsensitive()
    {
        await _database.AddAsync(
            new BookBuilder().WithTitle("Zorro").Build(),
            new BookBuilder().WithTitle("the Hobbit").Build());

        var result = await SendAsync(new GetBooksQuery(SortBy: "title"));

        result.Items.Select(b => b.Title).ShouldBe(["the Hobbit", "Zorro"]);
    }

    [Fact]
    public async Task GetBooks_SortsByTitle_AccentedLettersWithTheirBaseLetter()
    {
        await _database.AddAsync(
            new BookBuilder().WithTitle("Zorro").Build(),
            new BookBuilder().WithTitle("Émile").Build(),
            new BookBuilder().WithTitle("Ångström").Build(),
            new BookBuilder().WithTitle("apple").Build());

        var result = await SendAsync(new GetBooksQuery(SortBy: "title"));

        // "Ångström" sorts as "angstrom": before "apple", far before "Zorro".
        result.Items.Select(b => b.Title).ShouldBe(["Ångström", "apple", "Émile", "Zorro"]);
    }

    [Fact]
    public async Task GetBooks_SortsByAuthor_AccentedLettersWithTheirBaseLetter()
    {
        await _database.AddAsync(
            new BookBuilder().WithAuthor("Zola").Build(),
            new BookBuilder().WithAuthor("Ödön von Horváth").Build(),
            new BookBuilder().WithAuthor("orwell").Build());

        var result = await SendAsync(new GetBooksQuery(SortBy: "author"));

        result.Items.Select(b => b.Author).ShouldBe(["Ödön von Horváth", "orwell", "Zola"]);
    }

    [Fact]
    public async Task GetBooks_WithEqualSortValues_PagesDoNotOverlap()
    {
        var books = Enumerable.Range(0, 5).Select(_ => new BookBuilder().WithPrice(10m).Build()).ToArray();
        await _database.AddAsync(books);

        var seenIds = new List<Guid>();
        for (var page = 1; page <= 3; page++)
        {
            var result = await SendAsync(new GetBooksQuery(Page: page, PageSize: 2, SortBy: "price"));
            seenIds.AddRange(result.Items.Select(b => b.Id));
        }

        seenIds.ShouldBe(books.Select(b => b.Id), ignoreOrder: true);
    }

    public void Dispose() => _database.Dispose();

    private Task AddThreeBooksOrderedDifferentlyPerFieldAsync() => _database.AddAsync(
        new BookBuilder().WithTitle("Charlie").WithAuthor("Baker").WithPublishedYear(2005)
            .WithPrice(25m).WithStock(1).WithGenre(Genre.History).Build(),
        new BookBuilder().WithTitle("Alpha").WithAuthor("Carter").WithPublishedYear(2001)
            .WithPrice(100m).WithStock(2).WithGenre(Genre.SciFi).Build(),
        new BookBuilder().WithTitle("Bravo").WithAuthor("Adams").WithPublishedYear(1999)
            .WithPrice(9.99m).WithStock(3).WithGenre(Genre.Fantasy).Build());

    private async Task<PagedResult<BookDto>> SendAsync(GetBooksQuery query)
    {
        await using var context = _database.CreateContext();
        return await new GetBooksHandler(context).Handle(query, CancellationToken.None);
    }
}
