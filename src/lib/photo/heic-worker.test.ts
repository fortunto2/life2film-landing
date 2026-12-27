import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

it('fetches the HEIC reader again after a failed download, and once when it loaded', async () => {
  const posted: { error?: string }[] = [];
  const importScripts = vi.fn(() => { throw new Error('the network is down'); });
  const scope = { importScripts, postMessage: (m: { error?: string }) => posted.push(m), onmessage: null as null | ((e: unknown) => Promise<void>) };
  vi.stubGlobal('self', scope);
  // The reader itself: it loads, and finds no picture in an empty file.
  vi.stubGlobal('libheif', () => ({ ready: Promise.resolve(), HeifDecoder: class { decode() { return []; } } }));
  // @ts-expect-error the worker is a classic script with no exports; it is loaded for its `onmessage`
  await import('./heic-worker');
  const send = () => scope.onmessage!({ data: { file: new Blob([]), js: 'a.js', wasm: 'a.wasm' } });

  await send();
  importScripts.mockImplementation(() => undefined as never);
  await send();
  await send();
  expect(posted.map((m) => m.error)).toEqual(['the network is down', 'no picture inside', 'no picture inside']);
  expect(importScripts).toHaveBeenCalledTimes(2);
});
