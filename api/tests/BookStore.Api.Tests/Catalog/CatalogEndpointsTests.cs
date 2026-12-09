using System.Net;

namespace BookStore.Api.Tests.Catalog;

public sealed class CatalogEndpointsTests : IDisposable
{
    private readonly BookStoreApiFactory _factory = new();

    [Fact]
    public async Task CatalogSearch_WhenCatalogDown_Returns503ProblemDetails()
    {
        _factory.Catalog.IsDown = true;
        using var client = _factory.CreateClient();

        var response = await client.GetAsync("/api/catalog/search?q=dune");

        var problem = await response.ShouldBeProblemAsync(HttpStatusCode.ServiceUnavailable);
        problem["detail"]!.GetValue<string>().ShouldBe("The book catalog is temporarily unavailable. Please try again in a moment.");
    }

    public void Dispose() => _factory.Dispose();
}
