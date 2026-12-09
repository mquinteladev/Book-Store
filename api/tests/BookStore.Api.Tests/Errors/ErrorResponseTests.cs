using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace BookStore.Api.Tests.Errors;

public sealed class ErrorResponseTests : IDisposable
{
    private const string ErrorHandler = "BookStore.Api.Errors.GlobalExceptionHandler";

    private readonly BookStoreApiFactory _factory = new();
    private readonly HttpClient _client;

    public ErrorResponseTests()
    {
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task PostBook_WithoutTitle_Returns400WithoutInternalTypeNames()
    {
        var request = new JsonObject
        {
            ["openLibraryKey"] = "/works/OL46125W",
            ["author"] = "Isaac Asimov",
            ["genre"] = "SciFi",
            ["price"] = 15.99,
        };

        var response = await _client.PostAsJsonAsync("/api/books", request);

        var problem = await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        problem["detail"]!.GetValue<string>().ShouldNotContain("BookStore.");
    }

    [Fact]
    public async Task BadRequest_WithALineBreakInAValue_IsLoggedOnOneLine()
    {
        var response = await _client.GetAsync("/api/books?page=1%0D%0A[12:00:00 ERR] forged");

        await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        var warning = _factory.Logs.From(ErrorHandler).ShouldHaveSingleItem();
        warning.RenderMessage().ShouldNotContain("\n");
    }

    [Fact]
    public async Task CatalogOutage_IsNotLoggedAgainAsAnError()
    {
        _factory.Catalog.IsDown = true;

        var response = await _client.GetAsync("/api/catalog/search?q=dune");

        await response.ShouldBeProblemAsync(HttpStatusCode.ServiceUnavailable);
        _factory.Logs.From(ErrorHandler).ShouldBeEmpty();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }
}
