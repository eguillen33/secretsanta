// Copies text produced asynchronously (links are encrypted first), trying each
// clipboard API in turn. Returns false when the browser allowed none of them.
export async function copyText(getText: () => Promise<string>): Promise<boolean> {
  const text = getText();

  // Safari only allows clipboard writes started synchronously in the click,
  // which ClipboardItem with a promise supports
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const blob = text.then(value => new Blob([value], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      return true;
    } catch {
      // Fall through to the next method
    }
  }

  const value = await text;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to the next method
    }
  }

  return copyWithSelection(value);
}

// Legacy fallback for browsers without the async clipboard API
function copyWithSelection(value: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}
