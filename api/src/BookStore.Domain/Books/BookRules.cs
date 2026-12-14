using System.Text.RegularExpressions;

namespace BookStore.Domain.Books;

/// <summary>
/// Every limit for a book, in one place. Validators, domain guards and the database mapping all read from here,
/// so no number is written twice.
/// </summary>
public static partial class BookRules
{
    public const int MaxTitleLength = 300;
    public const int MaxAuthorLength = 300;
    public const int MaxDescriptionLength = 4000;
    public const decimal MaxPrice = 10_000m;
    public const int MaxStock = 100_000;
    public const int PriceDecimals = 2;

    // Built covers are about 60 characters; the cap stops a client from storing megabytes in this field.
    public const int MaxCoverUrlLength = 200;

    // Fixed, not configurable: the add-book rule only accepts covers from here, so the mapper must build them from the same place.
    public const string OpenLibraryCoversBaseUrl = "https://covers.openlibrary.org/";

    /// <summary>
    /// Whole cents only: 19.99 and 20 pass, 19.999 does not.
    /// </summary>
    public static bool HasValidPriceDecimals(decimal price) => decimal.Round(price, PriceDecimals) == price;

    /// <summary>
    /// Shape check only (no checksum): 13 digits, or 9 digits followed by a digit or uppercase 'X'.
    /// </summary>
    public static bool IsValidIsbn(string isbn) => isbn.Length switch
    {
        13 => isbn.All(char.IsAsciiDigit),
        10 => isbn[..9].All(char.IsAsciiDigit) && (char.IsAsciiDigit(isbn[9]) || isbn[9] == 'X'),
        _ => false,
    };

    /// <summary>
    /// Allows next year because publishers announce books before they are released.
    /// </summary>
    public static bool IsValidPublishedYear(int year, int currentYear) => year >= 0 && year <= currentYear + 1;

    /// <summary>
    /// No line breaks or other control characters: the text is logged, so one could forge a log line.
    /// </summary>
    public static bool HasNoControlCharacters(string? text) => text is null || !text.Any(char.IsControl);

    /// <summary>
    /// A work key such as "/works/OL45804W": the catalog only offers these, and adding a book only accepts these.
    /// </summary>
    public static bool IsOpenLibraryWorkKey(string key) => WorkKeyPattern().IsMatch(key);

    // \z, not $: $ also matches before a final line break. Real keys have about 8 digits; capping at 12 leaves
    // room to grow and stops a client from storing ever longer keys.
    [GeneratedRegex(@"^/works/OL[0-9]{1,12}W\z")]
    private static partial Regex WorkKeyPattern();
}
