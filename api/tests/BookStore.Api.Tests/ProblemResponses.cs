using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace BookStore.Api.Tests;

internal static class ProblemResponses
{
    public static async Task<JsonObject> ShouldBeProblemAsync(this HttpResponseMessage response, HttpStatusCode status)
    {
        response.StatusCode.ShouldBe(status);
        response.Content.Headers.ContentType.ShouldNotBeNull().MediaType.ShouldBe("application/problem+json");

        var problem = (await response.Content.ReadFromJsonAsync<JsonObject>()).ShouldNotBeNull();
        problem["status"]!.GetValue<int>().ShouldBe((int)status);
        return problem;
    }
}
