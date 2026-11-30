import { containsPattern, escapeLikePattern } from './escape-like-pattern';

describe('escapeLikePattern', () => {
  it('should leave plain text untouched', () => {
    expect(escapeLikePattern('Pampa Holding')).toBe('Pampa Holding');
  });

  it('should escape the LIKE wildcards so they match literally', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%');
    expect(escapeLikePattern('A_B')).toBe('A\\_B');
  });

  it('should escape the escape character itself', () => {
    expect(escapeLikePattern('a\\b')).toBe('a\\\\b');
  });

  it('should wrap the escaped text as a "contains" pattern', () => {
    expect(containsPattern('%_')).toBe('%\\%\\_%');
  });
});
