import { escapeLikePattern } from './like-pattern.util';

describe('escapeLikePattern', () => {
  it('should escape LIKE wildcards and the escape character', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%');
    expect(escapeLikePattern('a_b')).toBe('a\\_b');
    expect(escapeLikePattern('c:\\dir')).toBe('c:\\\\dir');
  });

  it('should keep every other character unchanged', () => {
    expect(escapeLikePattern('Programação 2026!')).toBe('Programação 2026!');
  });
});
