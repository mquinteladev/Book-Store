using System.Globalization;
using System.Net;
using System.Net.Sockets;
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

    /// <summary>
    /// The client a limit counts against: an IPv4 address, or a whole IPv6 /64. One network is usually given a /64,
    /// so counting single IPv6 addresses would let a client rotate through millions of them to dodge the limit.
    /// </summary>
    public static string ClientKey(IPAddress? address)
    {
        if (address is null)
        {
            return "unknown";
        }

        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (address.AddressFamily != AddressFamily.InterNetworkV6)
        {
            return address.ToString();
        }

        var bytes = address.GetAddressBytes();
        Array.Clear(bytes, 8, 8);
        return $"{new IPAddress(bytes)}/64";
    }

    private static RateLimitPartition<string> PerClientPerMinute(HttpContext context, int permitLimit) =>
        RateLimitPartition.GetFixedWindowLimiter(
            ClientKey(context.Connection.RemoteIpAddress),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permitLimit, Window = TimeSpan.FromMinutes(1) });
}
