import { describe, expect, it } from 'vitest';
import { withDequeueEvent } from './decoder-dequeue';

class OldDecoder {
  constructor(public init: { output: (x: unknown) => void; error: (e: unknown) => void }) {}
  static isConfigSupported() { return Promise.resolve({ supported: true }); }
}

describe('withDequeueEvent', () => {
  it('gives a pre-106 decoder addEventListener and fires dequeue after each output', () => {
    const scope: Record<string, unknown> = { VideoDecoder: OldDecoder };
    withDequeueEvent(scope);
    const seen: string[] = [];
    const D = scope.VideoDecoder as typeof OldDecoder;
    const d = new D({ output: (x) => seen.push(`out ${x}`), error: () => {} }) as OldDecoder & { addEventListener(t: string, l: () => void): void };
    d.addEventListener('dequeue', () => seen.push('dequeue'));
    d.init.output(1);
    expect(seen).toEqual(['out 1', 'dequeue']);
    expect(D.isConfigSupported).toBe(OldDecoder.isConfigSupported);
  });

  it('leaves a decoder that is already an EventTarget alone', () => {
    class New extends EventTarget {}
    const scope: Record<string, unknown> = { VideoDecoder: New };
    withDequeueEvent(scope);
    expect(scope.VideoDecoder).toBe(New);
  });
});
