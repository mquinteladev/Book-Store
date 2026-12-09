using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace BookStore.Infrastructure.Persistence;

/// <summary>
/// Creates or upgrades the database before the API starts taking requests, so nobody has to run `dotnet ef` by hand,
/// and adds the sample books to a brand-new database.
/// </summary>
internal sealed class DatabaseInitializer(IServiceScopeFactory scopeFactory) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<BookStoreDbContext>();

        await InitializeAsync(dbContext, cancellationToken);
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>
    /// The one place that migrates and seeds; tests call it too, so they start the database exactly like the API does.
    /// </summary>
    public static async Task InitializeAsync(BookStoreDbContext dbContext, CancellationToken cancellationToken = default)
    {
        // EF Core's UseSeeding flag (storeManagementPerformed) stays false when migrations run inside a transaction,
        // so "is this a new database?" is answered here: no migration applied yet.
        var appliedMigrations = await dbContext.Database.GetAppliedMigrationsAsync(cancellationToken);
        var isNewDatabase = !appliedMigrations.Any();

        await dbContext.Database.MigrateAsync(cancellationToken);

        // Only a new database gets samples, so a user who deletes every book doesn't get them back on restart.
        if (isNewDatabase)
        {
            await BookStoreSeeder.SeedAsync(dbContext, cancellationToken);
        }
    }
}
