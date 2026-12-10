using BookStore.Application.Common.Abstractions;
using BookStore.Infrastructure.OpenLibrary;
using BookStore.Infrastructure.Persistence;
using BookStore.Infrastructure.Persistence.Interceptors;
using BookStore.Infrastructure.Persistence.Queries;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

namespace BookStore.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var connectionString = configuration.GetConnectionString("BookStore")
            ?? throw new InvalidOperationException("Connection string 'BookStore' is missing.");
        connectionString = SqliteConnectionStrings.ResolveRelativePath(connectionString, environment.ContentRootPath);

        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<AuditTimestampsInterceptor>();

        services.AddDbContext<BookStoreDbContext>((serviceProvider, options) => options
            .UseSqlite(connectionString)
            // SQLite rebuilds a table to change a column, and EF turns foreign keys off around the rebuild outside the
            // migration's transaction, so every such migration logs this warning. It only matters if the process dies
            // mid-migration, and this database is local and created on first run: a warning on every first start
            // would only alarm.
            .ConfigureWarnings(warnings => warnings.Ignore(RelationalEventId.NonTransactionalMigrationOperationWarning))
            .AddInterceptors(
                serviceProvider.GetRequiredService<AuditTimestampsInterceptor>(),
                new SqliteCollationsInterceptor()));
        services.AddScoped<IBookStoreDbContext>(serviceProvider => serviceProvider.GetRequiredService<BookStoreDbContext>());
        services.AddScoped<IBookStatistics, SqlBookStatistics>();

        services.AddHostedService<DatabaseInitializer>();

        services.AddOpenLibraryCatalog();

        return services;
    }
}
