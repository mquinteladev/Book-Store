using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using BookStore.Application.Common.Abstractions;
using BookStore.Application.Features.Catalog.SearchCatalog;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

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

    [Fact]
    public async Task PostBook_WithoutGenre_InProduction_ReachesTheErrorHandler()
    {
        using var production = _factory.WithWebHostBuilder(builder => builder.UseEnvironment(Environments.Production));
        using var client = production.CreateClient();
        var request = new JsonObject
        {
            ["openLibraryKey"] = "/works/OL46125W",
            ["title"] = "Foundation",
            ["author"] = "Isaac Asimov",
            ["price"] = 15.99,
        };

        var response = await client.PostAsJsonAsync("/api/books", request);

        // Without the handler, status code pages would still send a ProblemDetails, but with no log line.
        await response.ShouldBeProblemAsync(HttpStatusCode.BadRequest);
        _factory.Logs.From(ErrorHandler).ShouldHaveSingleItem();
    }

    [Fact]
    public async Task UnexpectedError_Returns500WithoutDetails_AndWithTheCorrelationId()
    {
        using var failing = _factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<IBookCatalog>(new BrokenCatalog())));
        using var client = failing.CreateClient();

        var response = await client.GetAsync("/api/catalog/search?q=dune");

        var problem = await response.ShouldBeProblemAsync(HttpStatusCode.InternalServerError);
        problem.ContainsKey("detail").ShouldBeFalse();
        problem.ToJsonString().ShouldNotContain(BrokenCatalog.Secret);
        problem["correlationId"]!.GetValue<string>().ShouldNotBeNullOrEmpty();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private sealed class BrokenCatalog : IBookCatalog
    {
        public const string Secret = "connection string with a password";

        public Task<CatalogSearchResult> SearchAsync(string query, CancellationToken cancellationToken) =>
            throw new InvalidOperationException(Secret);
    }
}
