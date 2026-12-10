// A fake Open Library for the E2E stack: `GET /search.json?q=…` answers like the real service, scripted by the search
// term. `fields` and `limit` are ignored. Started by `node e2e/open-library-stub/server.mjs`.
//   __empty        no results
//   __down-<id>    always 500
//   __flaky-<id>   500 for the first 3 hits (one API request: 1 attempt + 2 retries), then the normal books
//   anything else  the books from search-response.mjs
// Hits are counted per exact term, so each test uses its own suffix.
import { createServer } from 'node:http';
import { ports } from '../ports.mjs';
import { searchResponse } from './search-response.mjs';

const FAILING_HITS_PER_FLAKY_TERM = 3;

/** @type {Map<string, number>} */
const hits = new Map();

/** @param {string} term @param {number} hit @returns {{ status: number, body: unknown }} */
function answer(term, hit) {
  if (term === '__empty') return { status: 200, body: { numFound: 0, num_found: 0, docs: [] } };
  if (/^__down-./.test(term)) return { status: 500, body: { error: 'stub: always down' } };
  if (/^__flaky-./.test(term) && hit <= FAILING_HITS_PER_FLAKY_TERM) {
    return { status: 500, body: { error: `stub: flaky, hit ${hit}` } };
  }
  return { status: 200, body: searchResponse(term) };
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  /** @param {number} status @param {unknown} body */
  const send = (status, body) => {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(body));
  };

  if (request.method !== 'GET') return send(405, { error: 'GET only' });
  if (url.pathname === '/health') return send(200, { status: 'ok' });
  if (url.pathname !== '/search.json') return send(404, { error: `no route ${url.pathname}` });

  // The API escapes search operators with a backslash; like the real service, read them as plain characters.
  const term = (url.searchParams.get('q') ?? '').replace(/\\(.)/g, '$1');
  const hit = (hits.get(term) ?? 0) + 1;
  hits.set(term, hit);
  const { status, body } = answer(term, hit);
  console.log(`q=${JSON.stringify(term)} hit ${hit} -> ${status}`);
  send(status, body);
});

server.listen(ports.stub, () => console.log(`fake Open Library on http://localhost:${ports.stub}`));
