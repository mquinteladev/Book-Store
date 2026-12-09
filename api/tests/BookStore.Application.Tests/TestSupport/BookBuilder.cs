using BookStore.Domain.Books;

namespace BookStore.Application.Tests.TestSupport;

/// <summary>
/// Builds a valid book, so each test only spells out the fields it cares about.
/// Every book gets its own Open Library key, so tests never trip the unique index by accident.
/// </summary>
public sealed class BookBuilder
{
    private static int _nextKey;

    private string _openLibraryKey = $"/works/OL{Interlocked.Increment(ref _nextKey)}W";
    private string _title = "Test Book";
    private string _author = "Test Author";
    private string? _isbn;
    private int? _publishedYear = 2000;
    private Genre _genre = Genre.Fiction;
    private decimal _price = 10m;
    private int _stock = 1;

    public BookBuilder WithOpenLibraryKey(string openLibraryKey) => With(() => _openLibraryKey = openLibraryKey);

    public BookBuilder WithTitle(string title) => With(() => _title = title);

    public BookBuilder WithAuthor(string author) => With(() => _author = author);

    public BookBuilder WithIsbn(string? isbn) => With(() => _isbn = isbn);

    public BookBuilder WithPublishedYear(int? publishedYear) => With(() => _publishedYear = publishedYear);

    public BookBuilder WithGenre(Genre genre) => With(() => _genre = genre);

    public BookBuilder WithPrice(decimal price) => With(() => _price = price);

    public BookBuilder WithStock(int stock) => With(() => _stock = stock);

    public Book Build() => Book.Create(
        _openLibraryKey,
        _title,
        _author,
        _isbn,
        _publishedYear,
        coverUrl: null,
        _genre,
        _price,
        _stock,
        description: null);

    private BookBuilder With(Action set)
    {
        set();
        return this;
    }
}
