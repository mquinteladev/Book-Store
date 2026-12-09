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

    public TaskCompletionSource RequestReceived { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public void RespondWith(HttpStatusCode status, string body) =>
        _respond = _ => Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(body) });

    public void RespondWithDocs(params object[] docs) =>
        _respond = _ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(new { num_found = docs.Length, docs }),
        });

    public void RespondInTurn(params HttpResponseMessage[] responses)
    {
        var next = new Queue<HttpResponseMessage>(responses);
        _respond = _ => Task.FromResult(next.Dequeue());
    }

    public void Throw(Exception exception) => _respond = _ => Task.FromException<HttpResponseMessage>(exception);

    // Headers arrive at once, then the body never finishes: the resilience handler is already done at that point.
    public void SendHeadersThenStall() =>
        _respond = _ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StallingContent() });

    public void NeverRespond() => _respond = async cancellationToken =>
    {
        await Task.Delay(Timeout.Infinite, cancellationToken);
        throw new UnreachableException();
    };

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        LastRequest = request;
        RequestReceived.TrySetResult();
        return _respond(cancellationToken);
    }

    private sealed class StallingContent : HttpContent
    {
        protected override Task SerializeToStreamAsync(Stream stream, TransportContext? context) =>
            SerializeToStreamAsync(stream, context, CancellationToken.None);

        protected override async Task SerializeToStreamAsync(Stream stream, TransportContext? context, CancellationToken cancellationToken)
        {
            await stream.WriteAsync("{\"docs\":["u8.ToArray(), cancellationToken);
            await Task.Delay(Timeout.Infinite, cancellationToken);
        }

        protected override bool TryComputeLength(out long length)
        {
            length = 0;
            return false;
        }
    }
}
