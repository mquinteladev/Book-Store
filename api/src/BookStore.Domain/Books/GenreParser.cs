namespace BookStore.Domain.Books;

public static class GenreParser
{
    /// <summary>
    /// Case-insensitive match on the genre <b>name</b> only.
    /// Unlike <see cref="Enum.TryParse{TEnum}(string?, bool, out TEnum)"/>, numbers such as "2" or "999" are rejected,
    /// so a numeric value can never leak in as a genre.
    /// </summary>
    public static bool TryParse(string? value, out Genre genre)
    {
        foreach (var candidate in Enum.GetValues<Genre>())
        {
            if (string.Equals(candidate.ToString(), value?.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                genre = candidate;
                return true;
            }
        }

        genre = default;
        return false;
    }
}
