using System.Text.Json.Serialization;
using BookStore.Api.Endpoints;
using BookStore.Api.Errors;
using BookStore.Api.Middleware;
using BookStore.Api.RateLimiting;
using BookStore.Application;
using BookStore.Application.Common.Correlation;
using BookStore.Infrastructure;
using Serilog;

const string OpenCorsPolicy = "Open";

var builder = WebApplication.CreateBuilder(args);

// preserveStaticLogger: each host keeps its own logger instead of the global Log.Logger (tests run hosts in parallel).
builder.Services.AddSerilog(
    (services, logger) => logger
        .ReadFrom.Configuration(builder.Configuration)
        .ReadFrom.Services(services),
    preserveStaticLogger: true);

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    // Genre travels as its name ("SciFi"). allowIntegerValues: false, because the default also accepts "genre": 2.
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false));

    // A missing or null required field is a 400, instead of silently becoming Fiction, 0 or null.
    options.SerializerOptions.RespectRequiredConstructorParameters = true;
    options.SerializerOptions.RespectNullableAnnotations = true;

    // Numbers must be JSON numbers: the web defaults would also read "15.99", a string the contract doesn't allow.
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});

builder.Services.AddOpenApi();
builder.Services.AddBookStoreRateLimits(builder.Configuration);

// Any origin, so the web client works from any dev port. Production would list its origins in config.
builder.Services.AddCors(options => options.AddPolicy(OpenCorsPolicy, policy => policy
    .AllowAnyOrigin()
    .AllowAnyHeader()
    .AllowAnyMethod()
    .WithExposedHeaders(CorrelationContext.HeaderName)));

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
    context.ProblemDetails.Extensions["correlationId"] = CorrelationContext.Id);
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

// Default is true only in Development; elsewhere bad JSON would get a bare 400 that skips GlobalExceptionHandler.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);

var app = builder.Build();

// Order matters: the correlation id comes first, so every later log line carries it.
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseCors(OpenCorsPolicy);
app.UseSerilogRequestLogging();
app.UseExceptionHandler();
app.UseStatusCodePages();
// After status code pages, so a 429 gets the same problem details body as every other error.
app.UseRateLimiter();

// Development only: in production the API map and a UI that can call every write endpoint would be public.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "Book Store API"));
    app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
}

app.MapBookEndpoints();
app.MapCatalogEndpoints();

app.Run();
