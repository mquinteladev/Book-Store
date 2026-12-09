using Microsoft.Data.Sqlite;

namespace BookStore.Infrastructure.Persistence;

internal static class SqliteConnectionStrings
{
    /// <summary>
    /// SQLite resolves a relative file path against the process's working directory, so running from /api,
    /// from the project folder or through `dotnet ef` would each use a different file. Anchoring it to the
    /// content root makes them all use the same database. Absolute paths and in-memory databases are left as they are.
    /// </summary>
    public static string ResolveRelativePath(string connectionString, string contentRootPath)
    {
        var builder = new SqliteConnectionStringBuilder(connectionString);
        var dataSource = builder.DataSource;

        var keepAsIs = string.IsNullOrEmpty(dataSource)
            || dataSource == ":memory:"
            || builder.Mode == SqliteOpenMode.Memory
            || dataSource.StartsWith("file:", StringComparison.OrdinalIgnoreCase)
            || Path.IsPathRooted(dataSource);

        if (keepAsIs)
        {
            return connectionString;
        }

        builder.DataSource = Path.GetFullPath(Path.Combine(contentRootPath, dataSource));
        return builder.ToString();
    }
}
