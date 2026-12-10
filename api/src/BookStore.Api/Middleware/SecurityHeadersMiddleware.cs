namespace BookStore.Api.Middleware;

/// <summary>
/// Stops browsers from guessing a response's type and from framing any page (Swagger UI against clickjacking).
/// Set when the response starts, because the exception handler clears headers before it writes an error.
/// </summary>
internal sealed class SecurityHeadersMiddleware(RequestDelegate next)
{
    public Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.XContentTypeOptions = "nosniff";
            context.Response.Headers.ContentSecurityPolicy = "frame-ancestors 'none'";
            return Task.CompletedTask;
        });

        return next(context);
    }
}
