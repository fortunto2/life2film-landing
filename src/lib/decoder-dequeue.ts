// Chrome before 106 ships VideoDecoder and AudioDecoder that are not EventTargets: mediabunny's
// decoder.addEventListener('dequeue', …) threw «this.decoder.addEventListener is not a function»
// (auto-montage, Chrome 103, Dec 2026). mediabunny also waits on 'dequeue' to feed more packets,
// so a no-op would stall: the stand-in fires it after every output, when the queue has shrunk.
type DecoderClass = new (init: { output: (x: unknown) => void; error: (e: unknown) => void }) => object;

export function withDequeueEvent(scope: Record<string, unknown>): void {
  for (const name of ['VideoDecoder', 'AudioDecoder']) {
    const Orig = scope[name] as DecoderClass | undefined;
    if (!Orig || typeof (Orig.prototype as { addEventListener?: unknown }).addEventListener === 'function') continue;
    const Patched = class extends Orig {
      private dequeueListeners: Array<() => void>;
      constructor(init: { output: (x: unknown) => void; error: (e: unknown) => void }) {
        const listeners: Array<() => void> = [];
        super({ ...init, output: (x: unknown) => { init.output(x); for (const l of listeners) l(); } });
        this.dequeueListeners = listeners;
      }
      addEventListener(type: string, listener: () => void): void {
        if (type === 'dequeue') this.dequeueListeners.push(listener);
      }
      removeEventListener(type: string, listener: () => void): void {
        if (type === 'dequeue') this.dequeueListeners = this.dequeueListeners.filter((l) => l !== listener);
      }
    };
    Object.defineProperty(Patched, 'name', { value: name });
    scope[name] = Patched;
  }
}
