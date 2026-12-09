using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace BookStore.Api.Tests.Contracts;

/// <summary>
/// The repo-root /contracts files the web client tests read. UPDATE_CONTRACTS=1 rewrites them instead of comparing.
/// </summary>
internal static class ContractFile
{
    private static readonly bool UpdateRequested = Environment.GetEnvironmentVariable("UPDATE_CONTRACTS") == "1";

    private static readonly JsonSerializerOptions WriteOptions = new()
    {
        WriteIndented = true,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private static readonly string Folder = Path.Combine(FindRepositoryRoot(), "contracts");

    public static string Read(string fileName) => File.ReadAllText(Path.Combine(Folder, fileName));

    public static void ShouldMatch(string fileName, JsonNode actual)
    {
        var path = Path.Combine(Folder, fileName);
        var actualText = actual.ToJsonString(WriteOptions);

        if (UpdateRequested)
        {
            File.WriteAllText(path, actualText + "\n");
            return;
        }

        File.Exists(path).ShouldBeTrue($"contracts/{fileName} is missing. Run: UPDATE_CONTRACTS=1 dotnet test");
        JsonNode.DeepEquals(actual, JsonNode.Parse(File.ReadAllText(path))).ShouldBeTrue(
            $"contracts/{fileName} no longer matches the API. If the change is deliberate, run UPDATE_CONTRACTS=1 dotnet test. Actual:\n{actualText}");
    }

    private static string FindRepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "api", "BookStore.slnx")))
        {
            directory = directory.Parent;
        }

        return directory?.FullName ?? throw new InvalidOperationException("Repository root (with api/BookStore.slnx) not found.");
    }
}
