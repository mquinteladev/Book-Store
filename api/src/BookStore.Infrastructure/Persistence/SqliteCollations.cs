using System.Globalization;
using Microsoft.Data.Sqlite;

namespace BookStore.Infrastructure.Persistence;

/// <summary>
/// SQLite's built-in NOCASE only folds A to Z, so "Ångström" and "Émile" sort after "Zorro". This collation compares
/// text the way a reader expects: case-insensitive, with accented letters next to their base letter.
/// SQLite keeps custom collations per connection, so every connection must register it before a query sorts by
/// a column that uses it.
/// </summary>
internal static class SqliteCollations
{
    public const string UnicodeNoCase = "UNICODE_NOCASE";

    public static void Register(SqliteConnection connection) =>
        connection.CreateCollation(
            UnicodeNoCase,
            (left, right) => string.Compare(left, right, CultureInfo.InvariantCulture, CompareOptions.IgnoreCase));
}
