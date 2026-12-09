using System.Text.Json.Serialization;
using BookStore.Api.Endpoints;
using BookStore.Application;
using BookStore.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

// Genre travels as its name ("SciFi"). allowIntegerValues: false, because the default also accepts "genre": 2.
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false)));

var app = builder.Build();

app.MapGet("/", () => "Book Store API");
app.MapBookEndpoints();

app.Run();
