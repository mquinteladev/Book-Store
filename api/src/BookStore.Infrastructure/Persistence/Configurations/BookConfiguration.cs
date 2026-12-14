using BookStore.Domain.Books;
using BookStore.Infrastructure.Persistence.Converters;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using static System.FormattableString;

namespace BookStore.Infrastructure.Persistence.Configurations;

internal sealed class BookConfiguration : IEntityTypeConfiguration<Book>
{
    // SQLite has no date type, so values come back as DateTimeKind.Unspecified and would serialize without a 'Z'.
    private static readonly ValueConverter<DateTime, DateTime> UtcConverter = new(
        value => value,
        value => DateTime.SpecifyKind(value, DateTimeKind.Utc));

    public void Configure(EntityTypeBuilder<Book> book)
    {
        // The last line of defence: the entity already enforces these, so only a bug or a manual edit can trip them.
        // The limits come from BookRules, so they can't drift from the domain's.
        book.ToTable(table =>
        {
            table.HasCheckConstraint(
                "CK_Books_Price",
                Invariant($"\"Price\" > 0 AND \"Price\" <= {PriceInCentsConverter.ToCents(BookRules.MaxPrice)}"));
            table.HasCheckConstraint(
                "CK_Books_Stock",
                Invariant($"\"Stock\" >= 0 AND \"Stock\" <= {BookRules.MaxStock}"));
        });

        book.HasKey(b => b.Id);

        book.Property(b => b.Title)
            .HasMaxLength(BookRules.MaxTitleLength)
            .UseCollation(SqliteCollations.UnicodeNoCase); // BINARY would sort "the Hobbit" after "Zorro", NOCASE "Émile" after it.

        book.Property(b => b.Author)
            .HasMaxLength(BookRules.MaxAuthorLength)
            .UseCollation(SqliteCollations.UnicodeNoCase);

        book.Property(b => b.Description)
            .HasMaxLength(BookRules.MaxDescriptionLength);

        // Whole cents in an INTEGER column: exact, and sorted and compared as a number (see PriceInCentsConverter).
        book.Property(b => b.Price)
            .HasConversion(new PriceInCentsConverter());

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
