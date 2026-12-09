using System.Text.Json.Serialization;
using BookStore.Api.Endpoints;
using BookStore.Api.Errors;
using BookStore.Api.Middleware;
using BookStore.Application;
using BookStore.Application.Common.Correlation;
using BookStore.Infrastructure;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSerilog((services, logger) => logger
    .ReadFrom.Configuration(builder.Configuration)
    .ReadFrom.Services(services));

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

builder.Services.ConfigureHttpJsonOptions(options =>
{
    // Genre travels as its name ("SciFi"). allowIntegerValues: false, because the default also accepts "genre": 2.
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false));

    // A missing or null required field is a 400, instead of silently becoming Fiction, 0 or null.
    options.SerializerOptions.RespectRequiredConstructorParameters = true;
    options.SerializerOptions.RespectNullableAnnotations = true;
});

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
    context.ProblemDetails.Extensions["correlationId"] = CorrelationContext.Id);
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

// Default is true only in Development; elsewhere bad JSON would get a bare 400 that skips GlobalExceptionHandler.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);

var app = builder.Build();

// Order matters; see README, "Request pipeline".
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseSerilogRequestLogging();
app.UseExceptionHandler();
app.UseStatusCodePages();

app.MapGet("/", () => "Book Store API");
app.MapBookEndpoints();
app.MapCatalogEndpoints();

app.Run();
