/**
 * While a tool works: the screen stays on, and a page left halfway says so.
 *
 * 14 days to 29 Dec 2026: of the people who chose a file and pressed run, 20% on Android and 11% on
 * Windows got neither a result nor an error, and half of the Android runs that did finish took over
 * 30 seconds, about when a phone turns its screen off and slows the page down. Nothing told a person
 * who gave up from a page the phone had stopped.
 *
 * A run is a press (`tool:started`, sent by ToolPage and `track`) with its button disabled: a press the
 * tool refused never disables it. Tools without a run button answer in seconds and are left out.
 */
import { track } from '../track';

export function keepRuns(button: HTMLButtonElement): void {
  let pressed = false;
  let since = 0;
  let hiddenSent = false;
  let lock: WakeLockSentinel | null = null;

  /** The browser drops the lock whenever the page is hidden, so it is asked for again on return. */
  async function hold() {
    if (!since || lock || document.hidden || !navigator.wakeLock) return;
    const run = since;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (since !== run || lock) return void got.release();
      lock = got;
      got.addEventListener('release', () => { if (lock === got) lock = null; });
    } catch {
      // Low battery or a browser that refuses: the run goes on without it.
    }
  }

  function settle() {
    if (button.disabled && pressed && !since) {
      since = performance.now();
      hiddenSent = false;
      void hold();
    } else if (!button.disabled && since) {
      since = 0;
      pressed = false;
      void lock?.release().catch(() => undefined);
      lock = null;
    }
  }

  function left(placement: 'hidden' | 'closed') {
    const bar = parseFloat(document.getElementById('fill')?.style.width ?? '');
    track('run_left', { placement, awake: String(!!lock) }, {
      seconds: Math.round((performance.now() - since) / 1000),
      percent: Number.isFinite(bar) ? bar : -1,
    });
  }

  addEventListener('tool:started', (e) => {
    if ((e as CustomEvent).detail !== 'tool_run') return;
    pressed = true;
    settle();
  });
  new MutationObserver(settle).observe(button, { attributes: true, attributeFilter: ['disabled'] });
  // Capture: the counter flushes its buffer on these same events, and this line has to be in it.
  addEventListener('visibilitychange', () => {
    if (!document.hidden) return void hold();
    if (!since || hiddenSent) return;
    hiddenSent = true;
    left('hidden');
  }, true);
  addEventListener('pagehide', () => {
    if (!since) return;
    hiddenSent = true; // Chrome hides a page it navigates away from after this event
    left('closed');
  }, true);
}
