using System.Reflection;
using BookStore.Application.Features.Books.AddBook;
using BookStore.Domain.Books;
using MediatR;

namespace BookStore.Api.Tests.Architecture;

public sealed class LayerDependencyTests
{
    private static readonly Assembly Domain = typeof(Book).Assembly;
    private static readonly Assembly Application = typeof(AddBookCommand).Assembly;

    // Application -> Infrastructure or Api is not listed: those references would be circular and fail the build.
    private static readonly string[] ForbiddenInApplication =
    [
        "Microsoft.AspNetCore",
        "Microsoft.EntityFrameworkCore.Relational",
        "Microsoft.EntityFrameworkCore.Sqlite",
        "System.Net.Http",
    ];

    [Fact]
    public void Domain_HasNoPackageDependencies()
    {
        // Only assemblies that ship with .NET itself; a NuGet package named System.Something would still be caught.
        var runtimeFolder = Path.GetDirectoryName(typeof(object).Assembly.Location)!;
        var packages = ReferencedAssemblyNames(Domain)
            .Where(name => !File.Exists(Path.Combine(runtimeFolder, name + ".dll")));

        packages.ShouldBeEmpty();
    }

    [Fact]
    public void Application_DoesNotReferenceInfrastructureAspNetOrEfProviders()
    {
        var leaks = ReferencedAssemblyNames(Application)
            .Where(name => ForbiddenInApplication.Any(forbidden => name.StartsWith(forbidden, StringComparison.Ordinal)));

        leaks.ShouldBeEmpty();
    }

    [Fact]
    public void Handlers_LiveInFeatureFolders()
    {
        var misplaced = Application.GetTypes()
            .Select(type => (Handler: type, Request: HandledRequest(type)))
            .Where(pair => pair.Request is not null)
            .Where(pair => !IsFeatureSlice(pair.Handler.Namespace) || pair.Handler.Namespace != pair.Request!.Namespace)
            .Select(pair => pair.Handler.FullName);

        misplaced.ShouldBeEmpty();
    }

    private static IEnumerable<string> ReferencedAssemblyNames(Assembly assembly) =>
        assembly.GetReferencedAssemblies().Select(reference => reference.Name!);

    private static Type? HandledRequest(Type type) => type.GetInterfaces()
        .Where(contract => contract.IsGenericType && contract.GetGenericTypeDefinition() == typeof(IRequestHandler<,>))
        .Select(contract => contract.GetGenericArguments()[0])
        .FirstOrDefault();

    // BookStore.Application.Features.<Area>.<UseCase>, for example Features.Books.AddBook.
    private static bool IsFeatureSlice(string? ns) =>
        ns is not null
        && ns.StartsWith("BookStore.Application.Features.", StringComparison.Ordinal)
        && ns.Split('.').Length == 5;
}
