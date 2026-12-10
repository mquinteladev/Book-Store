using System.Text;
using System.Text.RegularExpressions;

namespace BookStore.Infrastructure.OpenLibrary;

/// <summary>
/// Turns what the user typed into plain search text. Open Library reads some characters and the words AND, OR and NOT
/// as operators: "!23" means "every book without 23", which scans the whole catalog and times out.
/// </summary>
internal static partial class OpenLibraryQuery
{
    // Punctuation the index leaves out anyway: a space finds the same books, where an escaped "?" would match nothing.
    private const string Dropped = "?*()[]{}^~:\"/\\!|";

    // Characters that carry meaning in a title ("Catch-22", "C++", "Pride & Prejudice"), so they are kept, escaped.
    private const string Escaped = "&+-";

    public static string ToPlainText(string query)
    {
        var text = new StringBuilder(query.Length * 2);
        foreach (var character in query)
        {
            if (Dropped.Contains(character, StringComparison.Ordinal))
            {
                text.Append(' ');
                continue;
            }

            if (Escaped.Contains(character, StringComparison.Ordinal))
            {
                text.Append('\\');
            }

            text.Append(character);
        }

        // In lower case they are ordinary words.
        return OperatorWord().Replace(text.ToString(), match => match.Value.ToLowerInvariant());
    }

    [GeneratedRegex(@"\b(?:AND|OR|NOT)\b")]
    private static partial Regex OperatorWord();
}
