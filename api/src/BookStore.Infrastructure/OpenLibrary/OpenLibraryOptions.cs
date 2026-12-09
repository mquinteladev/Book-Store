using System.ComponentModel.DataAnnotations;

namespace BookStore.Infrastructure.OpenLibrary;

public sealed class OpenLibraryOptions
{
    public const string SectionName = "OpenLibrary";

    [Required, Url]
    public string BaseUrl { get; set; } = "";

    [Required, Url]
    public string CoversBaseUrl { get; set; } = "";

    [Required]
    public string UserAgent { get; set; } = "";

    [Range(1, 100)]
    public int SearchLimit { get; set; }

    [Range(1, 60)]
    public int AttemptTimeoutSeconds { get; set; }

    [Range(1, 120)]
    public int TotalTimeoutSeconds { get; set; }

    [Range(1, 10)]
    public int MaxRetryAttempts { get; set; }

    [Range(1, 10_000)]
    public int RetryDelayMilliseconds { get; set; }
}
