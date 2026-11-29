import { describe, it, expect } from 'vitest';
import { en } from './en';
import { es } from './es';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.fromEntries(Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value]]
      : Object.entries(flatten(value, `${prefix}${key}.`))));
}

// "{{name}}" placeholders and "<b>"-style tags must survive translation
const markers = (text: string) => (text.match(/\{\{\w+\}\}|<\/?\w+\/?>/g) ?? []).sort();

describe('translations', () => {
  const english = flatten(en as unknown as Tree);
  const spanish = flatten(es as unknown as Tree);

  it('should translate every English key into Spanish, and nothing else', () => {
    expect(Object.keys(spanish).sort()).toEqual(Object.keys(english).sort());
  });

  it('should keep the same placeholders and tags in Spanish', () => {
    for (const [key, text] of Object.entries(english)) {
      expect(markers(spanish[key]), key).toEqual(markers(text));
    }
  });

  it('should use neutral Latin American Spanish, without "vosotros" forms', () => {
    const text = Object.values(spanish).join(' ');
    expect(text).not.toMatch(/\b(vosotros|vosotras|os|vuestro|vuestra|vuestros|vuestras)\b/i);
  });
});
