using System.Net;
using BookStore.Api.RateLimiting;

namespace BookStore.Api.Tests.Middleware;

public sealed class RateLimitTests
{
    [Fact]
    public async Task Search_PastItsLimit_Returns429ProblemWithRetryAfter()
    {
        await using var factory = new BookStoreApiFactory(new Dictionary<string, string> { ["RateLimit:SearchPerMinute"] = "2" });
        using var client = factory.CreateClient();

        for (var i = 0; i < 2; i++)
        {
            (await client.GetAsync("/api/catalog/search?q=dune")).StatusCode.ShouldBe(HttpStatusCode.OK);
        }

        using var response = await client.GetAsync("/api/catalog/search?q=dune");

        await response.ShouldBeProblemAsync(HttpStatusCode.TooManyRequests);
        response.Headers.RetryAfter.ShouldNotBeNull();
    }

    [Fact]
    public async Task AnyEndpoint_PastTheGeneralLimit_Returns429()
    {
        await using var factory = new BookStoreApiFactory(new Dictionary<string, string> { ["RateLimit:RequestsPerMinute"] = "3" });
        using var client = factory.CreateClient();

        for (var i = 0; i < 3; i++)
        {
            (await client.GetAsync("/api/books")).StatusCode.ShouldBe(HttpStatusCode.OK);
        }

        using var response = await client.GetAsync("/api/books");

        await response.ShouldBeProblemAsync(HttpStatusCode.TooManyRequests);
    }

    [Theory]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:2:ffff:ffff:ffff:ffff")]
    [InlineData("203.0.113.7", "::ffff:203.0.113.7")]
    public void ClientKey_IsTheSameForOneIPv6NetworkAndForMappedIPv4(string first, string second)
    {
        RateLimitingExtensions.ClientKey(IPAddress.Parse(first))
            .ShouldBe(RateLimitingExtensions.ClientKey(IPAddress.Parse(second)));
    }

    [Theory]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:3::1")]
    [InlineData("203.0.113.7", "203.0.113.8")]
    public void ClientKey_DiffersForDifferentNetworksAndIPv4Addresses(string first, string second)
    {
        RateLimitingExtensions.ClientKey(IPAddress.Parse(first))
            .ShouldNotBe(RateLimitingExtensions.ClientKey(IPAddress.Parse(second)));
    }
}
