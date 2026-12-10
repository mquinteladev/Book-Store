using BookStore.Application.Common.Abstractions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;
using Serilog.Core;

namespace BookStore.Api.Tests;

/// <summary>
/// The real API on its own named in-memory database, so no test sees another test's books.
/// Startup runs the real migrations and seeding. Open Library is replaced by <see cref="Catalog"/>: no network calls.
/// </summary>
internal sealed class BookStoreApiFactory : WebApplicationFactory<Program>
{
    private readonly string _connectionString = $"Data Source=test-{Guid.NewGuid():N};Mode=Memory;Cache=Shared";
    private readonly SqliteConnection _keepAlive;
    private readonly IReadOnlyDictionary<string, string> _settings;

    /// <param name="settings">Configuration values to override, such as "RateLimit:SearchPerMinute".</param>
    public BookStoreApiFactory(IReadOnlyDictionary<string, string>? settings = null)
    {
        _settings = settings ?? new Dictionary<string, string>();

        // A shared in-memory database lives only while at least one connection to it is open.
        _keepAlive = new SqliteConnection(_connectionString);
        _keepAlive.Open();
    }

    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 9, 10, 0, 0, TimeSpan.Zero));

    public FakeBookCatalog Catalog { get; } = new();

    public LogCapture Logs { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:BookStore", _connectionString);
        foreach (var (key, value) in _settings)
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureTestServices(services => services
            .AddSingleton<TimeProvider>(Clock)
            .AddSingleton<IBookCatalog>(Catalog)
            .AddSingleton<ILogEventSink>(Logs));
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);

        if (disposing)
        {
            _keepAlive.Dispose();
        }
    }
}
