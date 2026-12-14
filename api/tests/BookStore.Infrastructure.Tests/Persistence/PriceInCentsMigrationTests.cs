using System.Globalization;
using System.Reflection;
using BookStore.Infrastructure.Persistence.Migrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace BookStore.Infrastructure.Tests.Persistence;

/// <summary>
/// A database created before prices were cents holds REAL prices; migrating must keep every price exactly.
/// </summary>
public sealed class PriceInCentsMigrationTests : IDisposable
{
    // A double can't hold these exactly: 0.29 * 100 is 28.999999999999996, so they prove the migration rounds.
    private static readonly double[] RealPrices = [0.01, 0.29, 0.57, 1.15, 4.35, 8.99, 16.5, 19.99, 9999.99, 10000];

    private readonly TestDatabase _database = TestDatabase.CreateWithoutSchema();

    [Fact]
    public async Task Up_TurnsEveryRealPriceIntoExactWholeCents()
    {
        await MigrateToAsync(MigrationId<UnicodeTitleAndAuthorCollation>());
        await InsertRealPricesAsync();

        await MigrateToAsync(MigrationId<PriceInCentsWithCheckConstraints>());

        (await StoredTypesAsync()).ShouldAllBe(type => type == "integer");
        (await StoredValuesAsync()).ShouldBe(RealPrices.Select(price => (long)Math.Round(price * 100)));

        await using var context = _database.CreateContext();
        var prices = await context.Books.OrderBy(b => b.Price).Select(b => b.Price).ToListAsync();
        prices.ShouldBe(RealPrices.Select(price => decimal.Parse(price.ToString("R", CultureInfo.InvariantCulture), CultureInfo.InvariantCulture)));
    }

    [Fact]
    public async Task Up_AddsTheCheckConstraints()
    {
        await MigrateToAsync(MigrationId<PriceInCentsWithCheckConstraints>());
        await using var context = _database.CreateContext();

        var tableSql = await context.Database
            .SqlQueryRaw<string>("""SELECT "sql" AS "Value" FROM "sqlite_master" WHERE "name" = 'Books'""")
            .SingleAsync();

        tableSql.ShouldContain("""CONSTRAINT "CK_Books_Price" CHECK ("Price" > 0 AND "Price" <= 1000000)""");
        tableSql.ShouldContain("""CONSTRAINT "CK_Books_Stock" CHECK ("Stock" >= 0 AND "Stock" <= 100000)""");
    }

    [Fact]
    public async Task Down_RestoresTheRealPrices()
    {
        await MigrateToAsync(MigrationId<UnicodeTitleAndAuthorCollation>());
        await InsertRealPricesAsync();
        await MigrateToAsync(MigrationId<PriceInCentsWithCheckConstraints>());

        await MigrateToAsync(MigrationId<UnicodeTitleAndAuthorCollation>());

        (await StoredTypesAsync()).ShouldAllBe(type => type == "real");
        await using var context = _database.CreateContext();
        var prices = await context.Database
            .SqlQueryRaw<double>("""SELECT "Price" AS "Value" FROM "Books" ORDER BY "Price" """)
            .ToListAsync();
        prices.ShouldBe(RealPrices);
    }

    public void Dispose() => _database.Dispose();

    private static string MigrationId<TMigration>()
        where TMigration : Migration =>
        typeof(TMigration).GetCustomAttribute<MigrationAttribute>()!.Id;

    private async Task MigrateToAsync(string migrationId)
    {
        await using var context = _database.CreateContext();
        await context.GetService<IMigrator>().MigrateAsync(migrationId);
    }

    // Raw SQL: the current model writes cents, and these rows must look like the old model wrote them.
    private async Task InsertRealPricesAsync()
    {
        await using var context = _database.CreateContext();
        for (var i = 0; i < RealPrices.Length; i++)
        {
            await context.Database.ExecuteSqlAsync($"""
                INSERT INTO "Books" ("Id", "OpenLibraryKey", "Title", "Author", "Genre", "Price", "Stock", "CreatedAtUtc", "UpdatedAtUtc")
                VALUES ({Guid.NewGuid()}, {$"/works/OL{i + 1}W"}, {$"Book {i}"}, 'Author', 'Fiction', {RealPrices[i]}, 1,
                        '2026-12-09 10:00:00', '2026-12-09 10:00:00')
                """);
        }
    }

    private async Task<List<string>> StoredTypesAsync()
    {
        await using var context = _database.CreateContext();
        return await context.Database
            .SqlQueryRaw<string>("""SELECT typeof("Price") AS "Value" FROM "Books" """)
            .ToListAsync();
    }

    private async Task<List<long>> StoredValuesAsync()
    {
        await using var context = _database.CreateContext();
        return await context.Database
            .SqlQueryRaw<long>("""SELECT "Price" AS "Value" FROM "Books" ORDER BY "Price" """)
            .ToListAsync();
    }
}
