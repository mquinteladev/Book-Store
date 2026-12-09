using System.Net;
using System.Net.Http.Json;
using BookStore.Application.Common.Correlation;

namespace BookStore.Api.Tests.Middleware;

public sealed class CorsTests : IDisposable
{
    private const string WebClientOrigin = "http://localhost:4200";

    private readonly BookStoreApiFactory _factory = new();
    private readonly HttpClient _client;

    public CorsTests()
    {
        _client = _factory.CreateClient();
    }

    [Fact]
    public async Task Preflight_FromAnyOrigin_ReturnsCorsHeaders()
    {
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/books");
        request.Headers.Add("Origin", WebClientOrigin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "content-type");

        using var response = await _client.SendAsync(request);

        response.StatusCode.ShouldBe(HttpStatusCode.NoContent);
        response.Headers.GetValues("Access-Control-Allow-Origin").ShouldBe(["*"]);
        response.Headers.GetValues("Access-Control-Allow-Methods").ShouldContain("POST");
    }

    [Fact]
    public async Task CrossOriginErrorResponse_HasAllowOriginHeader()
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/books")
        {
            Content = JsonContent.Create(new { title = "", genre = "SciFi", price = 0 }),
        };
        request.Headers.Add("Origin", WebClientOrigin);

        using var response = await _client.SendAsync(request);

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        response.Headers.GetValues("Access-Control-Allow-Origin").ShouldBe(["*"]);
        response.Headers.GetValues("Access-Control-Expose-Headers").ShouldContain(CorrelationContext.HeaderName);
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }
}
