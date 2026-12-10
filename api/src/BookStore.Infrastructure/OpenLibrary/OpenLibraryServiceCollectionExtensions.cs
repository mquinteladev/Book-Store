using BookStore.Application.Common.Abstractions;
using BookStore.Infrastructure.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Options;

namespace BookStore.Infrastructure.OpenLibrary;

internal static class OpenLibraryServiceCollectionExtensions
{
    public static IServiceCollection AddOpenLibraryCatalog(this IServiceCollection services)
    {
        services.AddOptions<OpenLibraryOptions>()
            .BindConfiguration(OpenLibraryOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddTransient<CorrelationIdDelegatingHandler>();
        services.AddHttpClient<IBookCatalog, OpenLibraryCatalog>((serviceProvider, client) =>
            {
                var options = serviceProvider.GetRequiredService<IOptions<OpenLibraryOptions>>().Value;
                client.BaseAddress = new Uri(options.BaseUrl);
                client.DefaultRequestHeaders.UserAgent.ParseAdd(options.UserAgent);

                // Off: the resilience handler times each attempt and the whole call, and OpenLibraryCatalog adds one
                // total timeout that also covers reading the body. HttpClient's own 100 s default would only get in the way.
                client.Timeout = Timeout.InfiniteTimeSpan;

                // A 10-result search is a few KB; the 2 GB default would let a faulty response fill memory first.
                client.MaxResponseContentBufferSize = 1_000_000;
            })
            .AddHttpMessageHandler<CorrelationIdDelegatingHandler>()
            .AddStandardResilienceHandler()
            .Configure((resilience, serviceProvider) =>
            {
                var options = serviceProvider.GetRequiredService<IOptions<OpenLibraryOptions>>().Value;
                resilience.AttemptTimeout.Timeout = TimeSpan.FromSeconds(options.AttemptTimeoutSeconds);
                resilience.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(options.TotalTimeoutSeconds);
                resilience.Retry.MaxRetryAttempts = options.MaxRetryAttempts;
                resilience.Retry.Delay = TimeSpan.FromMilliseconds(options.RetryDelayMilliseconds);
            });

        return services;
    }
}
