# Book Store

A small book store: a .NET 10 Web API (`/api`) that manages books in SQLite and searches Open Library, plus a web client
(`/web`, Angular 21 with PrimeNG and Tailwind CSS) to browse, add, edit and delete them. Shared response contracts live
in `/contracts`.

## Run the API

Prerequisite: the [.NET 10 SDK](https://dotnet.microsoft.com/download). No database server and no API keys are needed.

```bash
dotnet run --project api/src/BookStore.Api
```

- The API listens on **http://localhost:5080** and opens on Swagger UI (`/swagger`, served only in Development).
- The first run creates `api/src/BookStore.Api/bookstore.db`, applies the migrations, and adds 8 sample books, one
  per genre. Data survives restarts.
- To start over, stop the API and delete `api/src/BookStore.Api/bookstore.db`.
- It runs on plain HTTP, so a fresh clone works without a development certificate.

## Run the web client

Prerequisite: [Node.js 24 LTS](https://nodejs.org/) (any version Angular 21 supports: 20.19+, 22.12+ or 24+). Start the
API first.

```bash
cd web
npm ci
npm start
```

The web client opens on **http://localhost:4200** and calls the API at the `apiBaseUrl` in
`web/src/environments/environment.development.ts` (http://localhost:5080). A production build (`npm run build`) calls
the API on its own origin instead, so the server that hosts it routes `/api` to the API; no address is built in.

| | Web | API | Open Library |
|---|---|---|---|
| Development (`npm start` + `dotnet run`) | 4200 | 5080 | the real one |
| End to end (`npm run e2e`) | 4201 | 5081 | a fake one on 5090 |

```bash
cd web
npm test                          # unit and component tests
npx playwright install chromium   # once
npm run e2e                       # end-to-end tests
npm run e2e:live                  # optional: one test against the real Open Library
npm run verify                    # format check, lint, unit tests, build, end-to-end tests
```

End-to-end tests need the .NET 10 SDK too: they start a fake Open Library, the API (with a new SQLite file per run) and
the web client on their own ports, so a running dev stack is never touched. `E2E_PORT_OFFSET` moves all three ports if
they are taken.

## Test the API

```bash
dotnet test api/BookStore.slnx
dotnet format api/BookStore.slnx --verify-no-changes
```

The tests need no network: Open Library is replaced by a stub, and each test gets its own in-memory SQLite database.

## What the tests cover

- **API:** validators and handlers run on a real in-memory SQLite database; the Open Library client runs against a
  stub that can be slow, fail or send bad data; the HTTP tests check status codes, error bodies, CORS, rate limits and
  security headers.
- **Web client:** the stores, the repository and its error mapping, and each component driven the way a user would,
  with a fake repository.
- **End to end:** the real API and web client in Chromium, with a fake Open Library: paging, sorting, the genre filter,
  adding, editing and deleting, a failed search, prices typed or pasted in European notation, long titles and
  keyboard focus. Every test fails on a console error,
  and the main screens are scanned with axe for accessibility.
- **Shared contracts:** the JSON files in `/contracts` are checked against real API responses and read by the web
  client's tests, so the two sides can't drift apart.

## Configuration

Settings are in `api/src/BookStore.Api/appsettings.json`; any of them can be overridden with an environment variable.

| Environment variable | Default | Purpose |
|---|---|---|
| `ConnectionStrings__BookStore` | `Data Source=bookstore.db` | SQLite file, resolved against the API project folder |
| `OpenLibrary__BaseUrl` | `https://openlibrary.org/` | Open Library address |
| `OpenLibrary__SearchLimit` | `10` | Results per search |
| `OpenLibrary__AttemptTimeoutSeconds` | `3` | Time limit for one attempt |
| `OpenLibrary__TotalTimeoutSeconds` | `8` | Time limit for a whole search, retries included |
| `OpenLibrary__MaxRetryAttempts` | `2` | Retries after a failed attempt |
| `OpenLibrary__RetryDelayMilliseconds` | `500` | First retry delay; later retries wait longer |
| `RateLimit__SearchPerMinute` | `30` | Searches per client per minute; more get a 429 |
| `RateLimit__RequestsPerMinute` | `600` | All requests per client per minute; more get a 429 |

`OpenLibrary__UserAgent` identifies the app to Open Library and has a working default. The Open Library settings are
checked at startup, so a bad value stops the API at once instead of failing on the first search.

## Endpoints

| Method and route | Purpose | Success | Errors |
|---|---|---|---|
| `GET /api/books?genre=&page=&pageSize=&sortBy=&sortDirection=` | List books, paged and sorted | 200 | 400 |
| `GET /api/books/{id}` | Get one book | 200 | 404 |
| `GET /api/books/genres` | Count books per genre | 200 | none |
| `POST /api/books` | Add a book picked from a catalog search | 201 | 400, 409 |
| `PUT /api/books/{id}` | Change genre, price, stock, and description | 200 | 400, 404 |
| `DELETE /api/books/{id}` | Remove a book | 204 | 404 |
| `GET /api/catalog/search?q=` | Search Open Library by title, author, or ISBN | 200 | 400, 503 |

Errors are [ProblemDetails](https://www.rfc-editor.org/rfc/rfc9457) with a `correlationId`; validation errors list each
field by its JSON name. Any route answers 429 past its rate limit (see Configuration). Swagger UI lists every route and parameter.

The hand-written SQL query (books per genre) is in
`api/src/BookStore.Infrastructure/Persistence/Queries/SqlBookStatistics.cs`.

## Trade-offs and decisions

- **Clean Architecture with vertical slices.** Four projects keep dependencies pointing inward; inside Application, each
  use case has its own folder. Architecture tests check the rules that project references can't.
- **No repository in the API.** `DbContext` is already a unit of work and a repository; Application uses it through an
  interface and never sees SQLite. The web client uses the Repository pattern, because its data source is HTTP.
- **MediatR is pinned to 12.5.0**, the last Apache-2.0 version, which has everything used here. As the spec notes, later
  versions need a commercial license for larger organizations.
- **Adding a book trusts the catalog result the client sends back**, after validating it like any other input. Saving
  never calls Open Library, so it works while Open Library is down; the cost is that a client could change a title before
  saving.
- **Open Library gets 3 s per attempt and 8 s in total.** Most searches take under 2.5 s. When Open Library is slow on a
  query it hasn't cached, the search ends with a 503 that asks the user to try again in a moment. A second search is
  usually fast, because Open Library has cached the query by then.
- **Prices are stored as integer cents** (19.99 as 1999); C#, JSON and the web client still use decimal prices.
  SQLite has no exact decimal type. EF Core 10 can sort a `decimal` stored as `TEXT`, but a CHECK constraint or a raw
  SQL tool compares that text as text, so `'9.00'` would count as more than `'10000'`. Whole cents are exact, sort as
  numbers and let CHECK constraints guard the price and stock limits. A sum in SQL is exact; an average in LINQ would
  drop a fraction of a cent, so none is used.
- **Price and stock limits are checked three times:** by the validator (an error on each field), by the `Book` entity
  (no code path can build a book past a limit), and by CHECK constraints in the database (nor can a manual edit).
- **ISBN is optional**, although the spec's field table lists it as a plain string. Many Open Library works have no ISBN,
  and refusing them would hide real books. Duplicates are still caught by the work key.
- **The description is typed in by hand.** The spec accepts a manual description, and fetching it would add an Open
  Library call each time a book is added.
- **The Header, Body and Footer share one signal store** instead of inputs and outputs: they share state, so the
  state has one owner, in the application layer.
- **The price field reads exactly what is typed.** It is a text input, not a number box: a number box in US mode
  drops a comma, so "19,99" was saved as $1,999.00 and "9.999,34" as $9.99, without an error. Prices are written in
  US notation (19.99, 1,250.00); anything else, such as European notation, is refused with a hint instead of
  guessed. Accepting the user's own notation would need their locale, and prices stay in US dollars. The API, too,
  only accepts prices and other numbers as JSON numbers, not as strings.
- **The web client mirrors the API's limits** for instant feedback, and a test compares them with a file the API
  generates, so the two can't drift apart.

## Security

The API is built to run on a developer's machine for this assessment. What it already does, and what a deployment
would add:

- **No login, by design.** The spec leaves authentication out, so anyone who can reach the port can add, edit and
  delete books. A deployment would put the write endpoints behind authentication, for example JWT bearer tokens with
  `RequireAuthorization()`.
- **CORS allows any origin**, so the web client works from any local port. It also means any page open in the same
  browser could call the API while it runs; a deployment would list its origins in configuration.
- **Any host name is accepted** (`AllowedHosts: "*"`), which suits localhost. A deployment would list its own
  domain names there, so requests that name another host are refused.
- **Limits:** every field has a length limit, titles and authors can't contain control characters, each client gets
  600 requests and 30 searches a minute (a whole IPv6 /64 counts as one client), and an Open Library response is
  read up to 1 MB.
- **HTTPS:** the API speaks plain HTTP on localhost. A deployment would end TLS at a reverse proxy, add
  `UseForwardedHeaders` and turn on HSTS. Every response already sends `nosniff` and `frame-ancestors 'none'`.
- **Swagger UI and the OpenAPI document** are served only in Development.
- **The client's copy of a book is trusted.** The API stores the title, author and cover sent with an Open Library key
  and doesn't fetch them again (see "What I'd do next").
- **The database file** is created next to the API (`bookstore.db`), and the schema is migrated on every start. A
  deployment would point `ConnectionStrings__BookStore` at a folder only the service account can use, and could run
  migrations as a separate step.
- **Logs** keep the length of search text and descriptions, not the text itself.
- **Dependencies:** `dotnet list package --vulnerable --include-transitive` finds none. That scan doesn't cover the
  .NET shared runtime, so run the API on the latest .NET 10 patch. MediatR stays on 12.5.0, the last Apache-2.0
  release.

## What I'd do next

- Fetch the description from Open Library's work endpoint, which returns it either as text or as an object.
- Page through catalog results, in the API and the add dialog; only the first page (10 results by default) is shown
  today.
- Re-fetch the chosen book by its key on save, instead of trusting the client's copy.
- Add optimistic concurrency to edits; today the last save wins.
- Add an audit table with user names once there is a login.
- For production, allow only known CORS origins and host names.
- Keep the genre filter, page and sort in the URL, so a view can be bookmarked and shared.
- Move the forms to Angular's Signal Forms once they are stable.
- Generate the web client's DTOs from the OpenAPI document.
- Test the Open Library circuit breaker's fail-fast end to end.
- Run the end-to-end tests in Firefox and WebKit too.
- Run `npm run verify` and `dotnet test` in CI on every push.
- Add a global Angular `ErrorHandler` that shows a toast for unexpected runtime errors; today the end-to-end tests fail
  on them, but a user would only see them in the console.
