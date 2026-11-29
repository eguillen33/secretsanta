import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard';

class FakeClipboardItem {
  constructor(public items: Record<string, Promise<Blob>>) {}
}

function stubDocument(execCommandResult: boolean | Error) {
  const textarea = { value: '', style: {}, setAttribute: vi.fn(), select: vi.fn(), remove: vi.fn() };
  const execCommand = vi.fn(() => {
    if (execCommandResult instanceof Error) throw execCommandResult;
    return execCommandResult;
  });
  vi.stubGlobal('document', {
    createElement: () => textarea,
    body: { appendChild: vi.fn() },
    execCommand,
  });
  return { textarea, execCommand };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('copyText', () => {
  it('should write a ClipboardItem when the browser supports it', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    vi.stubGlobal('navigator', { clipboard: { write, writeText: vi.fn() } });

    expect(await copyText(async () => 'https://example.test/pairing')).toBe(true);

    const [[[item]]] = write.mock.calls as [[[FakeClipboardItem]]];
    expect(await (await item.items['text/plain']).text()).toBe('https://example.test/pairing');
  });

  it('should fall back to writeText when write is refused', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    vi.stubGlobal('navigator', { clipboard: { write: vi.fn().mockRejectedValue(new Error('NotAllowedError')), writeText } });

    expect(await copyText(async () => 'link')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('link');
  });

  it('should fall back to writeText when ClipboardItem is missing (older Firefox)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', { clipboard: { write: vi.fn(), writeText } });

    expect(await copyText(async () => 'link')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('link');
  });

  it('should fall back to a text selection without the async clipboard API', async () => {
    vi.stubGlobal('ClipboardItem', undefined);
    vi.stubGlobal('navigator', {});
    const { textarea, execCommand } = stubDocument(true);

    expect(await copyText(async () => 'link')).toBe(true);
    expect(textarea.value).toBe('link');
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(textarea.remove).toHaveBeenCalled();
  });

  it('should report failure when every method is blocked, generating the text only once', async () => {
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    vi.stubGlobal('navigator', {
      clipboard: {
        write: vi.fn().mockRejectedValue(new Error('NotAllowedError')),
        writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')),
      },
    });
    stubDocument(new Error('execCommand blocked'));
    const getText = vi.fn(async () => 'link');

    expect(await copyText(getText)).toBe(false);
    expect(getText).toHaveBeenCalledTimes(1);
  });
});
