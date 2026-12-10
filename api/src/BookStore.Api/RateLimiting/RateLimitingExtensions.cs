using System.Globalization;
using System.Threading.RateLimiting;

namespace BookStore.Api.RateLimiting;

/// <summary>
/// Per-client request limits. Search has its own, tighter one: every search costs up to three calls to Open Library,
/// so a loop could get the server blocked there and break search for everyone. Both limits come from "RateLimit" in
/// configuration.
/// </summary>
public static class RateLimitingExtensions
{
    public const string SearchPolicy = "search";

    public static IServiceCollection AddBookStoreRateLimits(this IServiceCollection services, IConfiguration configuration)
    {
        var searchPerMinute = configuration.GetValue("RateLimit:SearchPerMinute", 30);
        var requestsPerMinute = configuration.GetValue("RateLimit:RequestsPerMinute", 600);

        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
                PerClientPerMinute(context, requestsPerMinute));
            options.AddPolicy(SearchPolicy, context => PerClientPerMinute(context, searchPerMinute));
            options.OnRejected = (context, _) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter =
                        ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                }

                return ValueTask.CompletedTask;
            };
        });
    }

    private static RateLimitPartition<string> PerClientPerMinute(HttpContext context, int permitLimit) =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permitLimit, Window = TimeSpan.FromMinutes(1) });
}
