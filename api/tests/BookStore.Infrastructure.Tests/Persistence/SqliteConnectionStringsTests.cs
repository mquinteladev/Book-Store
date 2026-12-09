using BookStore.Infrastructure.Persistence;
using Microsoft.Data.Sqlite;

namespace BookStore.Infrastructure.Tests.Persistence;

public class SqliteConnectionStringsTests
{
    private static readonly string ContentRoot = Path.Combine(Path.GetTempPath(), "BookStoreApi");

    [Fact]
    public void ResolveRelativePath_PutsRelativeFileUnderContentRoot()
    {
        var resolved = SqliteConnectionStrings.ResolveRelativePath("Data Source=bookstore.db", ContentRoot);

        new SqliteConnectionStringBuilder(resolved).DataSource.ShouldBe(Path.Combine(ContentRoot, "bookstore.db"));
    }

    [Theory]
    [InlineData("Data Source=:memory:")]
    [InlineData("Data Source=test-db;Mode=Memory;Cache=Shared")]
    [InlineData("Data Source=file:bookstore.db?mode=ro")]
    public void ResolveRelativePath_LeavesInMemoryAndUriDatabasesAsIs(string connectionString)
    {
        SqliteConnectionStrings.ResolveRelativePath(connectionString, ContentRoot).ShouldBe(connectionString);
    }

    [Fact]
    public void ResolveRelativePath_LeavesAbsolutePathAsIs()
    {
        var connectionString = $"Data Source={Path.Combine(Path.GetTempPath(), "elsewhere.db")}";

        SqliteConnectionStrings.ResolveRelativePath(connectionString, ContentRoot).ShouldBe(connectionString);
    }
}
