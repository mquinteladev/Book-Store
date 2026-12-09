namespace BookStore.Domain.Common;

/// <summary>
/// Entities with creation and last-change timestamps. Code only reads them;
/// persistence fills them in on save, so no caller can forget or fake them.
/// </summary>
public interface IAuditable
{
    DateTime CreatedAtUtc { get; }
    DateTime UpdatedAtUtc { get; }
}
