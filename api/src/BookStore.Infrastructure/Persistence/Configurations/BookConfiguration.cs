using BookStore.Domain.Books;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BookStore.Infrastructure.Persistence.Configurations;

internal sealed class BookConfiguration : IEntityTypeConfiguration<Book>
{
    // SQLite has no date type, so values come back as DateTimeKind.Unspecified and would serialize without a 'Z'.
    private static readonly ValueConverter<DateTime, DateTime> UtcConverter = new(
        value => value,
        value => DateTime.SpecifyKind(value, DateTimeKind.Utc));

    public void Configure(EntityTypeBuilder<Book> book)
    {
        book.HasKey(b => b.Id);

        book.Property(b => b.Title)
            .HasMaxLength(BookRules.MaxTitleLength)
            .UseCollation("NOCASE"); // SQLite's default BINARY collation would sort "the Hobbit" after "Zorro".

        book.Property(b => b.Author)
            .HasMaxLength(BookRules.MaxAuthorLength)
            .UseCollation("NOCASE");

        book.Property(b => b.Description)
            .HasMaxLength(BookRules.MaxDescriptionLength);

        // The SQLite provider stores decimal as TEXT and cannot ORDER BY it.
        // Price has at most 2 decimals and is at most 10 000, so double is exact enough.
        book.Property(b => b.Price)
            .HasConversion<double>();

        // Readable rows, and the hand-written genre query groups by name.
        book.Property(b => b.Genre)
            .HasConversion<string>();

        book.Property(b => b.CreatedAtUtc).HasConversion(UtcConverter);
        book.Property(b => b.UpdatedAtUtc).HasConversion(UtcConverter);

        book.HasIndex(b => b.OpenLibraryKey).IsUnique();

        // SQLite allows many NULLs in a unique index, so books without an ISBN don't collide.
        book.HasIndex(b => b.Isbn).IsUnique();
    }
}
