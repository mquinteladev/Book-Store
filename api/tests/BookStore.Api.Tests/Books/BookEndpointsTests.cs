using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Hosting;

namespace BookStore.Api.Tests.Books;

public sealed class BookEndpointsTests : IDisposable
{
    private readonly BookStoreApiFactory _factory = new();
    private readonly HttpClient _client;

    public BookEndpointsTests()
    {
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task PostBook_ThenGet_ReturnsTheSameBook()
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
    public async Task PostBook_WithInvalidFields_Returns400ListingEachFieldByItsJsonName()
    {
        var request = NewBookRequest();
        request["openLibraryKey"] = "OL46125W";
        request["price"] = 0;

        var response = await _client.PostAsJsonAsync("/api/books", request);

        var problem = await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        var errors = problem["errors"]!.AsObject();
        errors.Select(error => error.Key).ShouldBe(["openLibraryKey", "price"], ignoreOrder: true);
    }

    // The contract's numbers are JSON numbers. A number in a string ("15.99") is refused like any other bad body,
    // instead of being read: the default web JSON options would accept it.
    [Theory]
    [InlineData("price", "\"15.99\"")]
    [InlineData("price", "\"15,99\"")]
    [InlineData("stock", "\"3\"")]
    [InlineData("publishedYear", "\"1951\"")]
    public async Task PostBook_WithANumberSentAsAString_Returns400(string field, string json)
    {
        var request = NewBookRequest();
        request[field] = JsonNode.Parse(json);

        var response = await _client.PostAsJsonAsync("/api/books", request);

        var problem = await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        problem["detail"]!.GetValue<string>().ShouldBe("The request body or one of its parameters is not valid.");
    }

    [Fact]
    public async Task PutBook_WithAPriceSentAsAString_Returns400AndKeepsThePrice()
    {
        var created = await (await _client.PostAsJsonAsync("/api/books", NewBookRequest()))
            .Content.ReadFromJsonAsync<JsonObject>();
        var id = created!["id"]!.GetValue<string>();
        var update = new JsonObject { ["genre"] = "SciFi", ["price"] = "9999.34", ["stock"] = 3, ["description"] = null };

        var response = await _client.PutAsJsonAsync($"/api/books/{id}", update);

        await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        var book = await _client.GetFromJsonAsync<JsonObject>($"/api/books/{id}");
        book!["price"]!.GetValue<decimal>().ShouldBe(15.99m);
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
    public async Task GetRoot_RedirectsToSwagger()
    {
        using var client = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/");

        response.StatusCode.ShouldBe(HttpStatusCode.Redirect);
        response.Headers.Location!.OriginalString.ShouldBe("/swagger");
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/swagger/index.html")]
    [InlineData("/openapi/v1.json")]
    public async Task ApiDocs_InProduction_AreNotServed(string url)
    {
        using var production = _factory.WithWebHostBuilder(builder => builder.UseEnvironment(Environments.Production));
        using var client = production.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync(url);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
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
