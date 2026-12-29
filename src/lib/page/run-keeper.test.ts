import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const track = vi.hoisted(() => vi.fn());
vi.mock('../track', () => ({ track }));
import { keepRuns } from './run-keeper';

let on: Record<string, ((e: unknown) => void)[]>;
let changed: () => void;
let locks: { release: ReturnType<typeof vi.fn>; drop: () => void }[];
const doc = { hidden: false, getElementById: () => ({ style: { width: '40%' } }) };
const button = { disabled: false } as HTMLButtonElement;
const fire = (name: string, e: unknown = {}) => on[name]?.forEach((f) => f(e));
const press = () => fire('tool:started', { detail: 'tool_run' });
const disable = (v: boolean) => { button.disabled = v; changed(); };
const flush = () => new Promise((r) => setTimeout(r));

beforeEach(() => {
  on = {}; locks = []; doc.hidden = false; button.disabled = false; track.mockClear();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('addEventListener', (n: string, f: () => void) => (on[n] ??= []).push(f));
  vi.stubGlobal('MutationObserver', class { constructor(f: () => void) { changed = f; } observe() {} });
  vi.stubGlobal('navigator', { wakeLock: { request: vi.fn(async () => {
    let gone = () => {};
    const lock = { release: vi.fn(async () => gone()), drop: () => gone(), addEventListener: (_: string, f: () => void) => { gone = f; } };
    locks.push(lock);
    return lock;
  }) } });
  keepRuns(button);
});
afterEach(() => vi.unstubAllGlobals());

it('keeps the screen on from a run to its end, and lets go after it', async () => {
  press(); disable(true); await flush();
  expect(locks).toHaveLength(1);
  disable(false);
  expect(locks[0].release).toHaveBeenCalled();
  fire('pagehide');
  expect(track).not.toHaveBeenCalled();
});

it('takes the lock again when the page comes back in the middle of a run', async () => {
  press(); disable(true); await flush();
  doc.hidden = true; locks[0].drop(); fire('visibilitychange');
  doc.hidden = false; fire('visibilitychange'); await flush();
  expect(locks).toHaveLength(2);
});

it('lets go of a lock granted after the run ended', async () => {
  press(); disable(true); disable(false); await flush();
  expect(locks[0].release).toHaveBeenCalled();
});

it('counts a run left halfway, hidden once and closed, with how far it got', async () => {
  press(); disable(true); await flush();
  doc.hidden = true; fire('visibilitychange'); fire('visibilitychange'); fire('pagehide');
  expect(track.mock.calls.map((c) => [c[0], c[1].placement, c[2].percent])).toEqual([['run_left', 'hidden', 40], ['run_left', 'closed', 40]]);
});

it('a page closed while in front is one line, not two', async () => {
  press(); disable(true); await flush();
  fire('pagehide'); doc.hidden = true; fire('visibilitychange');
  expect(track.mock.calls.map((c) => c[1].placement)).toEqual(['closed']);
});

it('a press the tool refused, or a button disabled without a press, is not a run', async () => {
  press(); await flush(); fire('pagehide');
  expect(locks).toHaveLength(0);
  expect(track).not.toHaveBeenCalled();
});
