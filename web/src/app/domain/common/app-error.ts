/** Every way a repository call can fail, in terms the UI understands. No HTTP status codes past this point. */
export type AppError =
  /** The API rejected the input. Keys match the form controls (the API sends camelCase JSON names). */
  | { kind: 'validation'; message: string; fieldErrors: Record<string, string[]> }
  | { kind: 'not-found'; message: string }
  | { kind: 'duplicate'; message: string }
  | { kind: 'catalog-unavailable'; message: string }
  /** The API's rate limit: the same request works again after a short wait. */
  | { kind: 'too-many-requests'; message: string }
  /** The API could not be reached, or did not answer in time. */
  | { kind: 'network'; message: string }
  /** Anything else. The correlation id lets a report be found in the API logs. */
  | { kind: 'unexpected'; message: string; correlationId: string | null };
