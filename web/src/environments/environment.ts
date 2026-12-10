/**
 * Production build (`ng build`): the API is reached on the page's own origin, so the host routes `/api` to it (a
 * reverse proxy, or the API serving these files). One build then runs anywhere, with no address baked in.
 * `ng serve` swaps in environment.development.ts, and the E2E stack environment.e2e.ts.
 */
export const environment = {
  apiBaseUrl: location.origin,
};
