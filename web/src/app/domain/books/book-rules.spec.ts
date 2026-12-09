import apiBookRules from '@contracts/book-rules.json';
import { BOOK_RULES } from './book-rules';

describe('BOOK_RULES', () => {
  // The API tests write contracts/book-rules.json from the API's own limits.
  it('matches the limits the API enforces', () => {
    expect(BOOK_RULES).toEqual(apiBookRules);
  });
});
