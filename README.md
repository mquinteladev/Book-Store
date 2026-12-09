# Book Store

A small book store: a .NET 10 Web API (`/api`) that manages books in SQLite and searches Open Library, plus a web client (`/web`, coming later).

## Run the API

Prerequisite: [.NET 10 SDK](https://dotnet.microsoft.com/download).

```bash
dotnet run --project api/src/BookStore.Api
```

The API listens on http://localhost:5080.

Style check: `dotnet format api/BookStore.slnx --verify-no-changes`.
