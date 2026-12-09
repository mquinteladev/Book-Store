using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using BookStore.Application.Features.Catalog.SearchCatalog;
using BookStore.Domain.Books;

namespace BookStore.Api.Tests.Contracts;

public sealed class ContractFixtureTests
{
    private const string WebAddBookRequest = "add-book-request.json";

    [Theory]
    [InlineData("book.json")]
    [InlineData("paged-books.json")]
    [InlineData("genre-counts.json")]
    [InlineData("validation-problem.json")]
    [InlineData("problem-404.json")]
    [InlineData("problem-409.json")]
    [InlineData("catalog-search.json")]
    [InlineData("problem-503.json")]
    public async Task ContractFixtures_MatchRealResponses(string fileName)
    {
        using var factory = new BookStoreApiFactory();
        using var client = factory.CreateClient();

        using var response = await SendRequestBehindAsync(fileName, client, factory.Catalog);
        var body = (await response.Content.ReadFromJsonAsync<JsonNode>()).ShouldNotBeNull();

        ContractFile.ShouldMatch(fileName, ReplaceGeneratedValues(body));
    }

    [Fact]
    public async Task PostBook_WithWebClientRequest_Returns201()
    {
        using var factory = new BookStoreApiFactory();
        using var client = factory.CreateClient();

        using var response = await PostWebAddBookRequestAsync(client);

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Fact]
    public void BookRules_MatchContractFile()
    {
        var rules = new JsonObject
        {
            ["maxTitleLength"] = BookRules.MaxTitleLength,
            ["maxAuthorLength"] = BookRules.MaxAuthorLength,
            ["maxDescriptionLength"] = BookRules.MaxDescriptionLength,
            ["maxPrice"] = BookRules.MaxPrice,
            ["priceDecimals"] = BookRules.PriceDecimals,
            ["maxStock"] = BookRules.MaxStock,
            ["minSearchLength"] = SearchCatalogValidator.MinQueryLength,
            ["maxSearchLength"] = SearchCatalogValidator.MaxQueryLength,
        };

        ContractFile.ShouldMatch("book-rules.json", rules);
    }

    private static async Task<HttpResponseMessage> SendRequestBehindAsync(
        string fileName,
        HttpClient client,
        FakeBookCatalog catalog)
    {
        switch (fileName)
        {
            case "book.json":
                return await PostWebAddBookRequestAsync(client);
            case "paged-books.json":
                return await client.GetAsync("/api/books?pageSize=3");
            case "genre-counts.json":
                return await client.GetAsync("/api/books/genres");
            case "validation-problem.json":
                return await client.PostAsJsonAsync("/api/books", new
                {
                    openLibraryKey = "/works/OL46125W",
                    title = "",
                    author = "Isaac Asimov",
                    genre = "SciFi",
                    price = 0,
                });
            case "problem-404.json":
                return await client.GetAsync("/api/books/3f2c9a8e-0000-4000-8000-000000000404");
            case "problem-409.json":
                (await PostWebAddBookRequestAsync(client)).Dispose();
                return await PostWebAddBookRequestAsync(client);
            case "catalog-search.json":
                catalog.Result = new CatalogSearchResult(
                    [
                        new CatalogResultDto(
                            "/works/OL893414W",
                            "Dune",
                            "Frank Herbert",
                            "9780441013593",
                            1965,
                            "https://covers.openlibrary.org/b/id/11481354-M.jpg"),
                        new CatalogResultDto("/works/OL893461W", "Dune Messiah", "Frank Herbert", null, null, null),
                    ],
                    TotalFound: 48461);
                return await client.GetAsync("/api/catalog/search?q=dune");
            case "problem-503.json":
                catalog.IsDown = true;
                return await client.GetAsync("/api/catalog/search?q=dune");
            default:
                throw new ArgumentOutOfRangeException(nameof(fileName), fileName, "No request is defined for this contract file.");
        }
    }

    private static Task<HttpResponseMessage> PostWebAddBookRequestAsync(HttpClient client) =>
        client.PostAsync(
            "/api/books",
            new StringContent(ContractFile.Read(WebAddBookRequest), Encoding.UTF8, "application/json"));

    // Ids and trace ids differ on every run: check their format, then replace them with a fixed marker.
    private static JsonNode ReplaceGeneratedValues(JsonNode node)
    {
        switch (node)
        {
            case JsonObject jsonObject:
                foreach (var (name, value) in jsonObject.ToList())
                {
                    var marker = name switch
                    {
                        "id" => Marker(value, "<guid>", text => Guid.TryParse(text, out _)),
                        // ASP.NET falls back to the connection's request id when no trace is running.
                        "traceId" => Marker(value, "<any>", text => text.Length > 0),
                        // Format only: CorrelationIdTests checks that it is the id the client sent.
                        "correlationId" => Marker(value, "<any>", text => text.Length > 0),
                        _ => null,
                    };

                    if (marker is not null)
                    {
                        jsonObject[name] = marker;
                    }
                    else if (value is not null)
                    {
                        ReplaceGeneratedValues(value);
                    }
                }

                break;
            case JsonArray jsonArray:
                foreach (var item in jsonArray.Where(item => item is not null))
                {
                    ReplaceGeneratedValues(item!);
                }

                break;
        }

        return node;
    }

    private static JsonValue Marker(JsonNode? value, string marker, Func<string, bool> hasExpectedFormat)
    {
        var text = value?.GetValue<string>() ?? "";
        hasExpectedFormat(text).ShouldBeTrue($"Unexpected format: '{text}'");
        return JsonValue.Create(marker);
    }
}
