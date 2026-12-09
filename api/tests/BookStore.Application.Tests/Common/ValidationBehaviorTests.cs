using BookStore.Application.Common.Abstractions;
using BookStore.Application.Features.Books.AddBook;
using BookStore.Domain.Books;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace BookStore.Application.Tests.Common;

public sealed class ValidationBehaviorTests : IDisposable
{
    private readonly TestDatabase _database = TestDatabase.CreateWithSchema();

    [Fact]
    public async Task ValidationBehavior_WhenInvalid_DoesNotCallHandler()
    {
        // Over MaxPrice: only the validator rejects it, the domain would accept it.
        var command = new AddBookCommand
        {
            OpenLibraryKey = "/works/OL45804W",
            Title = "Dune",
            Author = "Frank Herbert",
            Genre = Genre.SciFi,
            Price = BookRules.MaxPrice + 1,
        };

        await using var services = BuildServices();
        await Should.ThrowAsync<ValidationException>(() => services.GetRequiredService<ISender>().Send(command));

        await using var context = _database.CreateContext();
        (await context.Books.CountAsync()).ShouldBe(0);
    }

    public void Dispose() => _database.Dispose();

    private ServiceProvider BuildServices() => new ServiceCollection()
        .AddLogging()
        .AddApplication()
        .AddScoped<IBookStoreDbContext>(_ => _database.CreateContext())
        .BuildServiceProvider();
}
