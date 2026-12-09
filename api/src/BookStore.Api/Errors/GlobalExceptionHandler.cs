using System.Text.Json;
using BookStore.Application.Common.Exceptions;
using BookStore.Domain.Common;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace BookStore.Api.Errors;

internal sealed class GlobalExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var problem = exception switch
        {
            ValidationException validation => ValidationProblem(validation),
            BadHttpRequestException badRequest => Problem(badRequest.StatusCode, BadRequestDetail(badRequest)),
            DomainException => Problem(StatusCodes.Status400BadRequest, exception.Message),
            NotFoundException => Problem(StatusCodes.Status404NotFound, exception.Message),
            DuplicateBookException => Problem(StatusCodes.Status409Conflict, exception.Message),
            CatalogUnavailableException => Problem(StatusCodes.Status503ServiceUnavailable, exception.Message),
            _ => Problem(StatusCodes.Status500InternalServerError, detail: null),
        };

        var status = problem.Status!.Value;
        if (status >= StatusCodes.Status500InternalServerError)
        {
            logger.LogError(exception, "Request failed with {StatusCode}", status);
        }
        else
        {
            logger.LogWarning("Request failed with {StatusCode}: {Detail}", status, problem.Detail ?? problem.Title);
        }

        httpContext.Response.StatusCode = status;
        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problem,
            Exception = exception,
        });
    }

    // Keys match the JSON the client sent ("price", not "Price"), so a form can put each error on its field.
    private static HttpValidationProblemDetails ValidationProblem(ValidationException exception) =>
        new(exception.Errors
            .GroupBy(failure => JsonNamingPolicy.CamelCase.ConvertName(failure.PropertyName))
            .ToDictionary(group => group.Key, group => group.Select(failure => failure.ErrorMessage).ToArray()))
        {
            Status = StatusCodes.Status400BadRequest,
        };

    private static ProblemDetails Problem(int status, string? detail) => new() { Status = status, Detail = detail };

    private static string BadRequestDetail(BadHttpRequestException exception) =>
        exception.InnerException is JsonException json ? json.Message : exception.Message;
}
