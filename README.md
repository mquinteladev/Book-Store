# Book Store

This is a small book store app made of three parts:

- **`/api`**: a .NET 10 Web API that keeps books in SQLite and searches Open Library.
- **`/web`**: an Angular 21 client, styled with PrimeNG and Tailwind CSS, where you can browse, add, edit and delete books.
- **`/contracts`**: the response contracts both sides share.

## Running the API

You only need the [.NET 10 SDK](https://dotnet.microsoft.com/download). There's no database server to install and no API key to set up.

```bash
dotnet run --project api/src/BookStore.Api
```

The API starts on **http://localhost:5080**, and in Development it opens on Swagger UI at `/swagger`.

On the first run it creates `api/src/BookStore.Api/bookstore.db`, applies the migrations and adds 8 sample books, one for each genre. Your data is kept between restarts. To start over, stop the API and delete that file.

The API runs on plain HTTP, so a fresh clone works without a development certificate.

## Running the web client

You'll need [Node.js 24 LTS](https://nodejs.org/). Any version Angular 21 supports also works: 20.19+, 22.12+ or 24+. Start the API first, then:

```bash
cd web
npm ci
npm start
```

The client opens on **http://localhost:4200**. It calls the API at the `apiBaseUrl` set in `web/src/environments/environment.development.ts`, which is http://localhost:5080.

A production build (`npm run build`) has no API address built in. It calls the API on its own origin, so whatever server hosts the build needs to route `/api` to the API.

Here are the ports each setup uses:

| | Web | API | Open Library |
|---|---|---|---|
| Development (`npm start` + `dotnet run`) | 4200 | 5080 | the real one |
| End to end (`npm run e2e`) | 4201 | 5081 | a fake one on 5090 |

### Web tests

```bash
cd web
npm test                          # unit and component tests
npx playwright install chromium   # only needed once
npm run e2e                       # end-to-end tests
npm run e2e:live                  # optional: one test against the real Open Library
npm run verify                    # format check, lint, unit tests, build and end-to-end tests
```

The end-to-end tests also need the .NET 10 SDK. They start their own fake Open Library, their own API (with a new SQLite file for each run) and their own web client, all on separate ports, so they never touch a dev stack you have running. If those ports are taken, set `E2E_PORT_OFFSET` to move all three.

## Testing the API

```bash
dotnet test api/BookStore.slnx
dotnet format api/BookStore.slnx --verify-no-changes
```

These tests don't need a network connection. A stub stands in for Open Library, and each test gets its own in-memory SQLite database.

## What the tests cover

- **API:** validators and handlers run against a real in-memory SQLite database. The Open Library client is tested against a stub that can be slow, fail or send back bad data. The HTTP tests check status codes, error bodies, CORS, rate limits and security headers.
- **Web client:** the stores, the repository and its error mapping, and every component, each driven the way a user would drive it, with a fake repository behind it.
- **End to end:** the real API and web client in Chromium, with a fake Open Library. The tests cover paging, sorting, the genre filter, adding, editing and deleting, a failed search, prices typed or pasted in European notation, long titles and keyboard focus. Any console error fails a test, and the main screens are scanned with axe for accessibility.
- **Shared contracts:** the JSON files in `/contracts` are checked against real API responses and also read by the web client's tests, so the two sides can't quietly drift apart.

## Configuration

Settings live in `api/src/BookStore.Api/appsettings.json`, and you can override any of them with an environment variable.

| Environment variable | Default | What it does |
|---|---|---|
| `ConnectionStrings__BookStore` | `Data Source=bookstore.db` | The SQLite file, resolved relative to the API project folder |
| `OpenLibrary__BaseUrl` | `https://openlibrary.org/` | Where Open Library lives |
| `OpenLibrary__SearchLimit` | `10` | How many results a search returns |
| `OpenLibrary__AttemptTimeoutSeconds` | `3` | Time limit for a single attempt |
| `OpenLibrary__TotalTimeoutSeconds` | `8` | Time limit for a whole search, retries included |
| `OpenLibrary__MaxRetryAttempts` | `2` | How many times a failed attempt is retried |
| `OpenLibrary__RetryDelayMilliseconds` | `500` | Delay before the first retry; later retries wait longer |
| `RateLimit__SearchPerMinute` | `30` | Searches allowed per client per minute; anything over gets a 429 |
| `RateLimit__RequestsPerMinute` | `600` | Requests of any kind allowed per client per minute; anything over gets a 429 |

There's also `OpenLibrary__UserAgent`, which tells Open Library who's calling. Its default works, so you shouldn't need to change it. The Open Library settings are checked at startup, so a bad value stops the API right away instead of surfacing on the first search.

## Endpoints

| Method and route | What it does | Success | Errors |
|---|---|---|---|
| `GET /api/books?genre=&page=&pageSize=&sortBy=&sortDirection=` | Lists books, paged and sorted | 200 | 400 |
| `GET /api/books/{id}` | Gets one book | 200 | 404 |
| `GET /api/books/genres` | Counts books per genre | 200 | none |
| `POST /api/books` | Adds a book picked from a catalog search | 201 | 400, 409 |
| `PUT /api/books/{id}` | Changes a book's genre, price, stock and description | 200 | 400, 404 |
| `DELETE /api/books/{id}` | Removes a book | 204 | 404 |
| `GET /api/catalog/search?q=` | Searches Open Library by title, author or ISBN | 200 | 400, 503 |

Errors come back as [ProblemDetails](https://www.rfc-editor.org/rfc/rfc9457) with a `correlationId`, and validation errors name each field by its JSON name. Any route returns a 429 once a client goes over its rate limit (see Configuration). Swagger UI lists every route and parameter.

The one hand-written SQL query, which counts books per genre, is in `api/src/BookStore.Infrastructure/Persistence/Queries/SqlBookStatistics.cs`.

## Trade-offs and decisions

**Clean Architecture with vertical slices.** The API is split into four projects, and their dependencies all point inward. Inside Application, each use case gets its own folder. Project references can't enforce every rule, so architecture tests check the rest.

**No repository in the API.** `DbContext` is already a unit of work and a repository. Application uses it through an interface and never sees SQLite directly. The web client does use the Repository pattern, because its data comes over HTTP.

**MediatR is pinned to 12.5.0.** That's the last Apache-2.0 release, and it has everything this project uses. As the spec points out, later versions need a commercial license for larger organizations.

**Adding a book trusts the catalog result the client sends back.** It's validated like any other input, but saving never calls Open Library again. That means you can still add books while Open Library is down. The downside is that a client could edit a title before saving.

**Open Library gets 3 seconds per attempt and 8 seconds overall.** Most searches finish in under 2.5 seconds. When Open Library is slow on a query it hasn't cached yet, the search ends with a 503 asking the user to try again in a moment. The second try is usually fast, because by then Open Library has cached the query.

**Prices are stored as whole cents** (19.99 is stored as 1999), while C#, JSON and the web client still work with decimal prices. SQLite has no exact decimal type. EF Core 10 can sort a `decimal` stored as `TEXT`, but a CHECK constraint or a raw SQL tool compares that text as text, so `'9.00'` would come out larger than `'10000'`. Whole cents are exact, sort as numbers and let CHECK constraints guard the price and stock limits. A sum in SQL stays exact. An average in LINQ would lose a fraction of a cent, so I don't use one.

**Price and stock limits are checked in three places.** The validator reports an error on each field. The `Book` entity makes sure no code path can create a book that breaks a limit. CHECK constraints in the database stop a manual edit from doing it either.

**ISBN is optional,** even though the spec's field table lists it as a plain string. Many Open Library works don't have an ISBN, and rejecting them would hide real books. Duplicates are still caught by the work key.

**You type the description yourself.** The spec allows a manual description, and fetching one would mean an extra Open Library call every time a book is added.

**The Header, Body and Footer share one signal store** rather than passing inputs and outputs around. They share state, so that state should have a single owner, and it lives in the application layer.

**The price field reads exactly what you type.** It's a text input, not a number box. In US mode a number box silently drops commas, so "19,99" was saved as $1,999.00 and "9.999,34" as $9.99, with no error. Prices are written in US notation (19.99, 1,250.00). Anything else, such as European notation, is rejected with a hint rather than guessed at. Accepting each user's own notation would mean knowing their locale, and prices are in US dollars anyway. The API is just as strict and only accepts prices and other numbers as JSON numbers, never as strings.

**The web client mirrors the API's limits** so users get instant feedback. A test compares those limits with a file the API generates, so the two can't drift apart.

## Security

The API is built to run on a developer's machine for this assessment. Here's what it already does and what a real deployment would add.

- **No login, by design.** The spec leaves authentication out, so anyone who can reach the port can add, edit and delete books. A deployment would put the write endpoints behind authentication, for example JWT bearer tokens with `RequireAuthorization()`.
- **CORS allows any origin.** That lets the web client run from any local port, but it also means any page open in the same browser could call the API while it's running. A deployment would list its allowed origins in configuration.
- **Any host name is accepted** (`AllowedHosts: "*"`), which is fine on localhost. A deployment would list its own domain names there, so requests naming any other host get refused.
- **Input and traffic limits.** Every field has a length limit, and titles and authors can't contain control characters. Each client gets 600 requests and 30 searches a minute, with a whole IPv6 /64 counted as one client. Open Library responses are read up to 1 MB.
- **HTTPS.** The API uses plain HTTP on localhost. A deployment would terminate TLS at a reverse proxy, add `UseForwardedHeaders` and turn on HSTS. Every response already sends `nosniff` and `frame-ancestors 'none'`.
- **Swagger UI and the OpenAPI document** are only served in Development.
- **The client's copy of a book is trusted.** The API stores the title, author and cover sent along with an Open Library key and doesn't fetch them again (see "What I'd do next").
- **The database file** (`bookstore.db`) sits next to the API, and the schema is migrated on every start. A deployment would point `ConnectionStrings__BookStore` at a folder only the service account can access, and might run migrations as a separate step.
- **Logs** record the length of search text and descriptions, never the text itself.
- **Dependencies.** `dotnet list package --vulnerable --include-transitive` finds nothing. That scan doesn't cover the .NET shared runtime, though, so run the API on the latest .NET 10 patch. MediatR stays on 12.5.0, the last Apache-2.0 release.

## What I'd do next

- Fetch the description from Open Library's work endpoint, which returns it either as plain text or as an object.
- Page through catalog results in both the API and the add dialog. Right now only the first page is shown (10 results by default).
- Re-fetch the chosen book by its key when saving, instead of trusting the client's copy.
- Add optimistic concurrency to edits. Today the last save wins.
- Add an audit table with user names once there's a login.
- For production, allow only known CORS origins and host names.
- Keep the genre filter, page and sort in the URL, so a view can be bookmarked and shared.
- Move the forms to Angular's Signal Forms once they're stable.
- Generate the web client's DTOs from the OpenAPI document.
- Test the Open Library circuit breaker's fail-fast behavior end to end.
- Run the end-to-end tests in Firefox and WebKit as well.
- Run `npm run verify` and `dotnet test` in CI on every push.
- Add a global Angular `ErrorHandler` that shows a toast for unexpected runtime errors. The end-to-end tests already fail on these, but a user would only ever see them in the console.
