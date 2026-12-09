using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;

namespace BookStore.Infrastructure.Tests.OpenLibrary;

/// <summary>
/// Stands in for Open Library at the bottom of the real HttpClient pipeline (resilience included).
/// </summary>
internal sealed class StubHttpMessageHandler : HttpMessageHandler
{
    private Func<CancellationToken, Task<HttpResponseMessage>> _respond =
        _ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));

    public HttpRequestMessage? LastRequest { get; private set; }

    public void RespondWith(HttpStatusCode status, string body) =>
        _respond = _ => Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body) });

    public void RespondWithDocs(params object[] docs) =>
        _respond = _ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(new { num_found = docs.Length, docs }),
        });

    public void Throw(Exception exception) => _respond = _ => Task.FromException<HttpResponseMessage>(exception);

    public void NeverRespond() => _respond = async cancellationToken =>
    {
        await Task.Delay(Timeout.Infinite, cancellationToken);
        throw new UnreachableException();
    };

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        LastRequest = request;
        return _respond(cancellationToken);
    }
}
