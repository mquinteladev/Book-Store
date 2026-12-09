using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using BookStore.Application.Common.Correlation;

namespace BookStore.Api.Tests.Middleware;

public sealed class CorrelationIdTests : IDisposable
{
    private readonly BookStoreApiFactory _factory = new();
    private readonly HttpClient _client;

    public CorrelationIdTests()
    {
        _client = _factory.CreateClient();
    }

    [Theory]
    [InlineData("/api/books", HttpStatusCode.OK)]
    [InlineData("/api/books/3f2c9a8e-0000-4000-8000-000000000404", HttpStatusCode.NotFound)]
    public async Task Request_WithValidCorrelationId_EchoesItOnSuccessAndError(string url, HttpStatusCode status)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add(CorrelationContext.HeaderName, "web-7f3c.1");

        using var response = await _client.SendAsync(request);

        response.StatusCode.ShouldBe(status);
        response.Headers.GetValues(CorrelationContext.HeaderName).ShouldBe(["web-7f3c.1"]);
    }

    [Fact]
    public async Task ErrorResponse_CarriesTheCorrelationIdInItsBody()
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/books/abc");
        request.Headers.Add(CorrelationContext.HeaderName, "web-7f3c.1");

        using var response = await _client.SendAsync(request);

        var problem = await response.Content.ReadFromJsonAsync<JsonObject>();
        problem!["correlationId"]!.GetValue<string>().ShouldBe("web-7f3c.1");
    }

    [Theory]
    [InlineData("a1234567890123456789012345678901234567890123456789012345678901234")]
    [InlineData("forged\nlog line")]
    [InlineData("web-7f3c\n")]
    [InlineData("has spaces")]
    public async Task Request_WithInvalidCorrelationId_GetsANewOne(string incoming)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/books");
        request.Headers.TryAddWithoutValidation(CorrelationContext.HeaderName, incoming);

        using var response = await _client.SendAsync(request);

        var used = response.Headers.GetValues(CorrelationContext.HeaderName).ShouldHaveSingleItem();
        used.ShouldNotBe(incoming);
        Guid.TryParseExact(used, "N", out _).ShouldBeTrue();
    }

    [Fact]
    public async Task Request_WithCorrelationIdOf64Characters_KeepsIt()
    {
        var incoming = new string('a', 64);
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/books");
        request.Headers.Add(CorrelationContext.HeaderName, incoming);

        using var response = await _client.SendAsync(request);

        response.Headers.GetValues(CorrelationContext.HeaderName).ShouldBe([incoming]);
    }

    [Fact]
    public async Task Request_WithoutCorrelationId_GetsANewOne()
    {
        using var response = await _client.GetAsync("/api/books");

        var used = response.Headers.GetValues(CorrelationContext.HeaderName).ShouldHaveSingleItem();
        Guid.TryParseExact(used, "N", out _).ShouldBeTrue();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }
}
