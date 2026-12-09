using System.Data.Common;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace BookStore.Infrastructure.Persistence.Interceptors;

/// <summary>
/// Registers <see cref="SqliteCollations"/> on every connection EF Core opens, so the Title and Author columns can
/// always be sorted.
/// </summary>
internal sealed class SqliteCollationsInterceptor : DbConnectionInterceptor
{
    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData) =>
        Register(connection);

    public override Task ConnectionOpenedAsync(
        DbConnection connection,
        ConnectionEndEventData eventData,
        CancellationToken cancellationToken = default)
    {
        Register(connection);
        return Task.CompletedTask;
    }

    private static void Register(DbConnection connection) =>
        SqliteCollations.Register((SqliteConnection)connection);
}
