import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it, vi } from 'vitest';

it('counts an offer card at half visibility once per placement, a wait card again as the result card', () => {
  const page = readFileSync('src/components/ToolPage.astro', 'utf8');
  const script = page.split('<script>').find((s) => s.includes("import { deviceOf }"))!.split('</script>')[0];
  const js = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const track = vi.fn();
  const card = (sdaPlacement: string) => {
    const link = { dataset: { sdaPlacement } };
    return { hidden: false, link, querySelector: () => link };
  };
  const side = card('tool-fade'), after = card('tool-fade-result');
  after.hidden = true;
  const document = {
    getElementById: () => null,
    querySelectorAll: (selector: string) => selector === '#appAfter, [data-apps]' ? [after, side] : [],
  };
  const observed = new Set<typeof side>(), onScreen = new Set<typeof side>();
  let notify: (entries: object[]) => void;
  function show(target: typeof side, intersectionRatio: number) {
    if (observed.has(target)) notify([{ target, intersectionRatio, isIntersecting: intersectionRatio > 0 }]);
  }
  class Observer {
    constructor(callback: typeof notify, options: IntersectionObserverInit) {
      expect(options.threshold).toBe(0.5);
      notify = callback;
    }
    /** The browser reports a target once when it starts to be observed. */
    observe(target: typeof side) { observed.add(target); if (onScreen.has(target)) show(target, 1); }
    unobserve(target: typeof side) { observed.delete(target); }
  }
  const phases: Record<string, (() => void)[]> = {};
  const listen = (name: string, f: () => void) => { (phases[name] ??= []).push(f); };
  new Function('require', 'exports', 'document', 'IntersectionObserver', 'addEventListener', js)(() => ({ track }), {}, document, Observer, listen);
  show(side, 0.49);
  show(after, 0);
  expect(track).not.toHaveBeenCalled();
  expect(observed.has(side)).toBe(true);
  notify!([0.5, 1].map((intersectionRatio) => ({ target: side, intersectionRatio, isIntersecting: true })));
  show(side, 1);
  after.link.dataset.sdaPlacement = 'tool-fade-wait';
  after.hidden = false;
  show(after, 1);
  after.link.dataset.sdaPlacement = 'tool-fade-result';
  onScreen.add(after);
  phases['tool:shown'].forEach((f) => f());
  phases['tool:saved'].forEach((f) => f());
  expect(track.mock.calls).toEqual([
    ['offer_seen', { placement: 'tool-fade' }],
    ['offer_seen', { placement: 'tool-fade-wait' }],
    ['offer_seen', { placement: 'tool-fade-result' }],
  ]);
});
