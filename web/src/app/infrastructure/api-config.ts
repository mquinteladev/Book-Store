import { InjectionToken } from '@angular/core';

/** Where the Book Store API lives, e.g. `http://localhost:5080` (no trailing slash). Set by the composition root. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

/**
 * The longest a call may go unanswered before it is reported as `network`. Well above the API's own worst case
 * (an 8 s catalog search), so the client never cuts off a slow answer the API would still give.
 */
export const REQUEST_TIMEOUT_MS = 15_000;
