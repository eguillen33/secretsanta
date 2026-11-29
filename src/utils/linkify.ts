export type TextPart =
  | { type: 'text'; value: string }
  | { type: 'link'; value: string; href: string };

// http(s) URLs only: other schemes (javascript:, data:, ...) are never matched
const URL_PATTERN = /\bhttps?:\/\/[^\s<>"']+/gi;
// Punctuation that usually ends the sentence rather than the URL
const TRAILING_PUNCTUATION = /[.,;:!?)\]}]+$/;

// Splits plain text into text and link parts. Nothing is parsed as HTML.
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  URL_PATTERN.lastIndex = 0;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    const candidate = match[0].replace(TRAILING_PUNCTUATION, '');
    const start = match.index;
    const end = start + candidate.length;
    URL_PATTERN.lastIndex = end;

    const href = safeHttpUrl(candidate);
    if (!href) continue;

    if (start > last) parts.push({ type: 'text', value: text.slice(last, start) });
    parts.push({ type: 'link', value: candidate, href });
    last = end;
  }

  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
  return parts;
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}
