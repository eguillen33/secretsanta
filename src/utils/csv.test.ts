import { describe, expect, it } from 'vitest';
import { escapeCSVField, generateAssignmentsCSV, toCSV, UTF8_BOM } from './csv';

describe('escapeCSVField', () => {
  it('leaves plain fields unquoted', () => {
    expect(escapeCSVField('Alice')).toBe('Alice');
    expect(escapeCSVField('José Ñúñez')).toBe('José Ñúñez');
  });

  it('quotes fields containing commas, quotes or newlines', () => {
    expect(escapeCSVField('García, Ana')).toBe('"García, Ana"');
    expect(escapeCSVField('Bob "The Builder"')).toBe('"Bob ""The Builder"""');
    expect(escapeCSVField('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCSVField('line1\r\nline2')).toBe('"line1\r\nline2"');
  });
});

describe('toCSV', () => {
  it('starts with a UTF-8 BOM and uses commas and CRLF', () => {
    const csv = toCSV([['a', 'b'], ['c', 'd']]);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('a,b\r\nc,d\r\n');
  });

  it('never uses tabs as the delimiter', () => {
    expect(toCSV([['a', 'b']])).not.toContain('\t');
  });
});

describe('generateAssignmentsCSV', () => {
  it('writes a header and one row per giver with their result link', () => {
    const link = 'https://example.com/secretsanta/pairing?from=Ana&to=abc%2B%3D';
    const csv = generateAssignmentsCSV([
      { giver: 'Ana', receiver: 'Bob', link },
      { giver: 'García, Luis', receiver: 'Ñoño', link: 'https://example.com/x?a=1,2' },
    ]);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('Giver,Receiver,Link');
    expect(lines[1]).toBe(`Ana,Bob,${link}`);
    expect(lines[2]).toBe('"García, Luis",Ñoño,"https://example.com/x?a=1,2"');
    expect(lines[3]).toBe('');
  });
});
