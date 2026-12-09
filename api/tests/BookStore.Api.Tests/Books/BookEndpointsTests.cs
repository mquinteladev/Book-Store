using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace BookStore.Api.Tests.Books;

public sealed class BookEndpointsTests : IDisposable
{
    private const int SampleBookCount = 8;

    private readonly BookStoreApiFactory _factory = new();
    private readonly HttpClient _client;

    public BookEndpointsTests()
    {
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task GetBooks_ReturnsSeededBooks()
    {
        var page = await _client.GetFromJsonAsync<JsonObject>("/api/books");

        page!["totalCount"]!.GetValue<int>().ShouldBe(SampleBookCount);
    }

    [Fact]
    public async Task PostBook_ThenGet_RoundTrips()
    {
        var created = await _client.PostAsJsonAsync("/api/books", NewBookRequest());
        created.StatusCode.ShouldBe(HttpStatusCode.Created);
        var createdBook = await created.Content.ReadFromJsonAsync<JsonObject>();

        var fetched = await _client.GetFromJsonAsync<JsonObject>(created.Headers.Location);

        fetched!["id"]!.GetValue<string>().ShouldBe(createdBook!["id"]!.GetValue<string>());
        fetched["title"]!.GetValue<string>().ShouldBe("Foundation");
        fetched["price"]!.GetValue<decimal>().ShouldBe(15.99m);
    }

    [Fact]
    public async Task PostBook_Invalid_Returns400WithCamelCaseFieldErrors()
    {
        var request = NewBookRequest();
        request["openLibraryKey"] = "OL46125W";
        request["price"] = 0;

        var response = await _client.PostAsJsonAsync("/api/books", request);

        var problem = await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        var errors = problem["errors"]!.AsObject();
        errors.Select(error => error.Key).ShouldBe(["openLibraryKey", "price"], ignoreOrder: true);
    }

    [Theory]
    [InlineData("2")]
    [InlineData("\"Poetry\"")]
    public async Task PostBook_WithNumericOrUnknownGenre_Returns400ProblemDetails(string genreJson)
    {
        var request = NewBookRequest();
        request["genre"] = JsonNode.Parse(genreJson);

        var response = await _client.PostAsJsonAsync("/api/books", request);

        await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task PostBook_WithoutGenre_Returns400()
    {
        var request = NewBookRequest();
        request.Remove("genre");

        var response = await _client.PostAsJsonAsync("/api/books", request);

        await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task PostBook_Duplicate_Returns409()
    {
        await _client.PostAsJsonAsync("/api/books", NewBookRequest());

        var response = await _client.PostAsJsonAsync("/api/books", NewBookRequest());

        await response.ShouldBeProblemAsync(HttpStatusCode.Conflict);
    }

    [Theory]
    [InlineData("stock")]
    [InlineData("description")]
    public async Task PutBook_WithoutARequiredField_Returns400AndChangesNothing(string missingField)
    {
        var book = await FirstBookAsync();
        var request = new JsonObject { ["genre"] = "History", ["price"] = 5.00, ["stock"] = 7, ["description"] = "New" };
        request.Remove(missingField);

        var response = await _client.PutAsJsonAsync($"/api/books/{book["id"]}", request);

        await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        var unchanged = await _client.GetFromJsonAsync<JsonObject>($"/api/books/{book["id"]}");
        unchanged!.ToJsonString().ShouldBe(book.ToJsonString());
    }

    [Fact]
    public async Task GetBook_WithNonGuidId_Returns404ProblemDetails()
    {
        var response = await _client.GetAsync("/api/books/abc");

        await response.ShouldBeProblemAsync(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task GetBooks_WithEmptySortParameters_UsesTheDefaultSort()
    {
        var sorted = await _client.GetFromJsonAsync<JsonObject>("/api/books");

        var response = await _client.GetAsync("/api/books?sortBy=&sortDirection=%20");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var page = await response.Content.ReadFromJsonAsync<JsonObject>();
        page!["items"]!.ToJsonString().ShouldBe(sorted!["items"]!.ToJsonString());
    }

    [Fact]
    public async Task GetBooks_ReturnsGenreAsStringName_AndDatesWithUtcMarker()
    {
        var book = await FirstBookAsync();

        book["genre"]!.GetValueKind().ShouldBe(JsonValueKind.String);
        book["createdAtUtc"]!.GetValue<string>().ShouldEndWith("Z");
        book["updatedAtUtc"]!.GetValue<string>().ShouldEndWith("Z");
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private static JsonObject NewBookRequest() => new()
    {
        ["openLibraryKey"] = "/works/OL46125W",
        ["title"] = "Foundation",
        ["author"] = "Isaac Asimov",
        ["genre"] = "SciFi",
        ["price"] = 15.99,
    };

    private async Task<JsonObject> FirstBookAsync()
    {
        var page = await _client.GetFromJsonAsync<JsonObject>("/api/books?pageSize=1");
        return page!["items"]![0]!.AsObject();
    }
}
