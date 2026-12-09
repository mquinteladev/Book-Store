using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace BookStore.Infrastructure.Persistence;

/// <summary>
/// Migrates the database on startup and adds sample books to a brand-new one.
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

    public static async Task InitializeAsync(BookStoreDbContext dbContext, CancellationToken cancellationToken = default)
    {
        // Not UseSeeding: its "database created" flag is unreliable with migrations.
        var appliedMigrations = await dbContext.Database.GetAppliedMigrationsAsync(cancellationToken);
        var isNewDatabase = !appliedMigrations.Any();

        await dbContext.Database.MigrateAsync(cancellationToken);

        // A user who deletes every book doesn't get the samples back on restart.
        if (isNewDatabase)
        {
            await BookStoreSeeder.SeedAsync(dbContext, cancellationToken);
        }
    }
}
