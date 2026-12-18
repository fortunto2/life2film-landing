// The Life2Film logo sting (rive/sting): built by rive/build.sh from gen.py, never by hand.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('rive sting', () => {
  it('ships a non-empty .riv', () => {
    const riv = resolve(root, 'public/rive/sting.riv');
    expect(existsSync(riv)).toBe(true);
    expect(statSync(riv).size).toBeGreaterThan(0);
  });

  it('has a state machine with the `still` and `replay` view model properties', () => {
    const rml = read('rive/sting/sting.rml');
    expect(rml).toMatch(/<StateMachine\b/);
    expect(rml).toMatch(/<ViewModelPropertyBoolean name="still"/);
    expect(rml).toMatch(/<ViewModelPropertyTrigger name="replay"/);
  });

  it('keeps the brand mark arc angles', () => {
    const gen = read('rive/sting/gen.py');
    const m = gen.match(/^ARCS = \[(.*)\]$/m);
    expect(m).not.toBeNull();
    const pairs = [...m![1].matchAll(/\((-?[\d.]+), (-?[\d.]+)\)/g)].map((p) => [Number(p[1]), Number(p[2])]);
    expect(pairs).toEqual([
      [-81.7, 16.9],
      [33.0, 146.8],
      [163.5, 262.0],
    ]);
  });
});
