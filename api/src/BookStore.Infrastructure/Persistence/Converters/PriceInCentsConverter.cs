using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BookStore.Infrastructure.Persistence.Converters;

/// <summary>
/// Stores a price as whole cents (19.99 as 1999). SQLite has no exact decimal type: an INTEGER is exact, sorts and
/// compares as a number, and lets a CHECK constraint guard the range. The domain and API keep using decimal.
/// </summary>
internal sealed class PriceInCentsConverter() : ValueConverter<decimal, long>(
    price => ToCents(price),
    cents => FromCents(cents))
{
    private const decimal CentsPerUnit = 100m;

    public static long ToCents(decimal price)
    {
        var cents = price * CentsPerUnit;

        // The entity allows only whole cents, so this can't happen today; if it ever does, fail instead of losing money.
        if (cents != decimal.Truncate(cents))
        {
            throw new InvalidOperationException($"A price of {price} has a fraction of a cent and can't be stored.");
        }

        return checked((long)cents);
    }

    public static decimal FromCents(long cents) => cents / CentsPerUnit;
}
