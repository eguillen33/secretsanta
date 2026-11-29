import { describe, expect, it } from 'vitest';
import { splitLinks } from './linkify';

describe('splitLinks', () => {
  it('returns plain text unchanged', () => {
    expect(splitLinks('Budget: $20, bring wrapping paper')).toEqual([
      { type: 'text', value: 'Budget: $20, bring wrapping paper' },
    ]);
  });

  it('turns http and https URLs into links', () => {
    expect(splitLinks('Wishlist at https://example.com/list?a=1&b=2 or http://foo.test/')).toEqual([
      { type: 'text', value: 'Wishlist at ' },
      { type: 'link', value: 'https://example.com/list?a=1&b=2', href: 'https://example.com/list?a=1&b=2' },
      { type: 'text', value: ' or ' },
      { type: 'link', value: 'http://foo.test/', href: 'http://foo.test/' },
    ]);
  });

  it('leaves trailing sentence punctuation out of the link', () => {
    expect(splitLinks('See https://example.com/party.')).toEqual([
      { type: 'text', value: 'See ' },
      { type: 'link', value: 'https://example.com/party', href: 'https://example.com/party' },
      { type: 'text', value: '.' },
    ]);
    expect(splitLinks('(https://example.com)')[1]).toEqual(
      { type: 'link', value: 'https://example.com', href: 'https://example.com/' },
    );
  });

  it('keeps javascript: and other schemes as plain text', () => {
    for (const text of ['javascript:alert(1)', 'JavaScript:alert(document.cookie)', 'data:text/html,<b>x</b>', 'ftp://example.com', 'mailto:a@b.c']) {
      expect(splitLinks(text)).toEqual([{ type: 'text', value: text }]);
    }
  });

  it('keeps HTML as plain text', () => {
    const text = '<a href="javascript:alert(1)">click</a> <img src=x onerror=alert(1)>';
    expect(splitLinks(text)).toEqual([{ type: 'text', value: text }]);
  });

  it('does not end a link inside quotes or angle brackets', () => {
    expect(splitLinks('<https://example.com>')).toEqual([
      { type: 'text', value: '<' },
      { type: 'link', value: 'https://example.com', href: 'https://example.com/' },
      { type: 'text', value: '>' },
    ]);
  });

  it('keeps newlines in the surrounding text', () => {
    expect(splitLinks('Line 1\nhttps://a.test\nLine 3').map(part => part.value)).toEqual(['Line 1\n', 'https://a.test', '\nLine 3']);
  });
});
