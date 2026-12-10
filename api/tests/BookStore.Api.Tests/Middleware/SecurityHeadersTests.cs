namespace BookStore.Api.Tests.Middleware;

public sealed class SecurityHeadersTests : IDisposable
{
    private readonly BookStoreApiFactory _factory = new();
    private readonly HttpClient _client;

    public SecurityHeadersTests()
    {
        _client = _factory.CreateClient();
    }

    [Theory]
    [InlineData("/api/books")]
    [InlineData("/api/books/00000000-0000-0000-0000-000000000001")]
    [InlineData("/no-such-route")]
    public async Task EveryResponse_ForbidsSniffingAndFraming(string url)
    {
        using var response = await _client.GetAsync(url);

        response.Headers.GetValues("X-Content-Type-Options").ShouldBe(["nosniff"]);
        response.Headers.GetValues("Content-Security-Policy").ShouldBe(["frame-ancestors 'none'"]);
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }
}
