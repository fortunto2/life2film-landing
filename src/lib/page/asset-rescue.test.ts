import { beforeEach, describe, expect, it, vi } from 'vitest';
import source from './asset-rescue.js?raw';

/** The page the inline script sees: only what it touches. */
function page({ storage = new Map<string, string>(), path = '/tools/fade-video/' } = {}) {
  let onError: (e: unknown) => void = () => {};
  const added: { src: string; type: string; onload?: () => void; tagName: string }[] = [];
  const shown: { textContent: string }[] = [];
  const counted: string[] = [];
  const reload = vi.fn();
  const w = {
    sda: (_: string, p: { placement: string }) => counted.push(p.placement),
    addEventListener: (_: string, f: typeof onError) => { onError = f; },
    setTimeout: (f: () => void) => f(),
    sessionStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
    location: { pathname: path, reload },
  };
  const d = {
    currentScript: { dataset: { dead: 'The tool did not load.' } },
    createElement: (tag: string) => ({ tagName: tag.toUpperCase(), setAttribute() {}, dataset: {}, src: '', type: '', textContent: '' }),
    head: { appendChild: (s: (typeof added)[0]) => added.push(s) },
    querySelector: () => ({ firstChild: null, insertBefore: (p: { textContent: string }) => shown.push(p) }),
  };
  new Function('window', 'document', source)(w, d);
  const fail = (src: string, tagName = 'SCRIPT') => onError({ target: { tagName, src } });
  return { added, shown, counted, reload, fail };
}

const OWN = 'https://life2film.com/_astro/Dropzone.abc.js';
const SPARE = 'https://life2film-site.pages.dev/_astro/Dropzone.abc.js';

describe('asset rescue', () => {
  let storage: Map<string, string>;
  beforeEach(() => { storage = new Map(); });

  it('takes a script that did not load from the spare host, as a module, without a reload', () => {
    const p = page({ storage });
    p.fail(OWN);
    expect(p.added.map((s) => [s.type, s.src])).toEqual([['module', SPARE]]);
    p.added[0].onload!();
    expect(p.counted).toEqual(['spare']);
    expect(p.reload).not.toHaveBeenCalled();
  });

  it('reloads once when the spare fails too, then says so instead of looping', () => {
    const first = page({ storage });
    first.fail(OWN); first.fail(SPARE); first.fail(SPARE);
    expect(first.reload).toHaveBeenCalledTimes(1);
    expect(first.shown).toHaveLength(0);

    const second = page({ storage });
    second.fail(OWN); second.fail(SPARE); second.fail(SPARE);
    expect(second.reload).not.toHaveBeenCalled();
    expect(second.shown.map((s) => s.textContent)).toEqual(['The tool did not load.']);
    expect(second.counted).toEqual(['dead']);
  });

  it('leaves pictures and other hosts alone', () => {
    const p = page({ storage });
    p.fail('https://life2film.com/_astro/a.png', 'IMG');
    p.fail('https://www.googletagmanager.com/gtag/js?id=G-1');
    expect(p.added).toHaveLength(0);
    expect(p.reload).not.toHaveBeenCalled();
  });
});
