namespace BookStore.Application.Common.Correlation;

/// <summary>
/// The correlation id of the request being handled. Async-local, so it reaches code that has no access to the
/// request, such as the handlers inside the Open Library HttpClient.
/// </summary>
public static class CorrelationContext
{
    public const string HeaderName = "X-Correlation-ID";

    private static readonly AsyncLocal<string?> CurrentId = new();

    public static string? Id
    {
        get => CurrentId.Value;
        set => CurrentId.Value = value;
    }
}
