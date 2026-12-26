import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropHover, filesPicker, hideStatus, readFailure, showPick, showStatus, unreadable } from './tool-dom';

/** The elements ToolStatus.astro renders, as plain objects: vitest runs without a DOM. */
function fakePage({ bar = true }: { bar?: boolean } = {}) {
  const classes = new Set<string>();
  // Like the real DOMTokenList: without `force` the class flips.
  const toggle = (c: string, force?: boolean) => {
    const on = force === undefined ? !classes.has(c) : force;
    if (on) classes.add(c); else classes.delete(c);
  };
  const nodes: Record<string, unknown> = {
    status: { hidden: true, classList: { toggle } },
    statusText: { textContent: '' },
    ...(bar ? { fill: { style: { width: '' } } } : {}),
  };
  vi.stubGlobal('document', { getElementById: (id: string) => nodes[id] ?? null });
  return {
    classes,
    status: nodes.status as { hidden: boolean },
    text: nodes.statusText as { textContent: string },
    fill: nodes.fill as { style: { width: string } },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('showPick', () => {
  const zone = (multiple: boolean) => {
    const label = { textContent: 'Choose a file' };
    const add = vi.fn();
    const drop = { classList: { add }, querySelector: (q: string) => (q === 'strong' ? label : { multiple }) };
    vi.stubGlobal('document', { getElementById: (id: string) => (id === 'drop' ? drop : null) });
    return { label, add };
  };
  it('names the file in the zone and marks it picked', () => {
    const { label, add } = zone(false);
    showPick('clip.mp4');
    expect(label.textContent).toBe('clip.mp4');
    expect(add).toHaveBeenCalledWith('picked');
  });
  it('leaves a zone that takes several files asking for more', () => {
    const { label, add } = zone(true);
    showPick('clip.mp4');
    expect(label.textContent).toBe('Choose a file');
    expect(add).not.toHaveBeenCalled();
  });
  it('does nothing on a page without a zone', () => {
    vi.stubGlobal('document', { getElementById: () => null });
    expect(() => showPick('clip.mp4')).not.toThrow();
  });
});

describe('showStatus', () => {
  it('reveals the line, writes the message and moves the bar', () => {
    const page = fakePage();
    showStatus('Encoding — 42%', 0.42);
    expect(page.status.hidden).toBe(false);
    expect(page.text.textContent).toBe('Encoding — 42%');
    expect(page.fill.style.width).toBe('42%');
    expect(page.classes.has('err')).toBe(false);
  });
  it('leaves the bar where it was when no fraction is given', () => {
    const page = fakePage();
    showStatus('half', 0.5);
    showStatus('still half');
    expect(page.fill.style.width).toBe('50%');
  });
  it('takes the bar back to 0 for a new run: 0 is a fraction, not «none»', () => {
    const page = fakePage();
    showStatus('Saved', 1);
    showStatus('Working… 0%', 0);
    expect(page.fill.style.width).toBe('0%');
  });
  it('rounds to whole percents and keeps the bar inside 0..100', () => {
    const page = fakePage();
    showStatus('a', 0.07); // 0.07 * 100 = 7.000000000000001
    expect(page.fill.style.width).toBe('7%');
    showStatus('b', 0.57); // 0.57 * 100 = 56.99999999999999
    expect(page.fill.style.width).toBe('57%');
    showStatus('c', 1.0000002);
    expect(page.fill.style.width).toBe('100%');
    showStatus('d', -0.2);
    expect(page.fill.style.width).toBe('0%');
  });
  it('marks an error, and an ordinary message never does: every progress tick after it stays plain', () => {
    const page = fakePage();
    showStatus('Could not read that file.', 1, true);
    expect(page.classes.has('err')).toBe(true);
    showStatus('clip.mp4');
    expect(page.classes.has('err')).toBe(false);
    showStatus('10%', 0.1);
    showStatus('20%', 0.2);
    expect(page.classes.has('err')).toBe(false);
  });
  it('writes the message on a page without a bar and ignores the fraction', () => {
    const page = fakePage({ bar: false });
    expect(() => showStatus('Recording…', 0.5)).not.toThrow();
    expect(page.text.textContent).toBe('Recording…');
  });
});

describe('hideStatus', () => {
  it('hides a line that was shown', () => {
    const page = fakePage();
    showStatus('Reading file…');
    hideStatus();
    expect(page.status.hidden).toBe(true);
  });
});

describe('dropHover', () => {
  it('adds `over` on drag in, removes it on leave and on drop, and always prevents the default', () => {
    const handlers: Record<string, (e: { preventDefault: () => void }) => void> = {};
    const classes = new Set<string>();
    const drop = {
      addEventListener: (type: string, fn: (e: { preventDefault: () => void }) => void) => { handlers[type] = fn; },
      classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
    } as unknown as HTMLElement;
    dropHover(drop);
    const prevented = vi.fn();
    for (const [type, over] of [['dragenter', true], ['dragleave', false], ['dragover', true], ['drop', false]] as const) {
      handlers[type]({ preventDefault: prevented });
      expect(classes.has('over')).toBe(over);
    }
    expect(prevented).toHaveBeenCalledTimes(4);
  });
});

describe('an unreadable pick', () => {
  it('is told by the context openVideo attaches, not by the sentence', () => {
    expect(unreadable(Object.assign(new Error('x'), { context: 'type=video/mp4 mb=40 head=unreadable:NotReadableError' }))).toBe(true);
    expect(unreadable(Object.assign(new Error('x'), { context: 'type=video/mp4 mb=40 head=ftyp:isom' }))).toBe(false);
    expect(unreadable(new Error('head=unreadable'))).toBe(false);
    expect(unreadable(null)).toBe(false);
  });
  it('adds audio to the accept list once, which opens the file list on Android', () => {
    const input = { accept: 'video/*' };
    filesPicker(input);
    filesPicker(input);
    expect(input.accept).toBe('video/*,audio/*');
  });
});

describe('readFailure', () => {
  const file = new File(['x'], 'a.mov');
  it('puts the reason into the page’s sentence with one full stop, then the hint', () => {
    expect(readFailure(file, new Error('Unknown format..'), 'Не удалось прочитать файл: {reason}', 'Пустой.', 'Подсказка.'))
      .toBe('Не удалось прочитать файл: Unknown format. Подсказка.');
    expect(readFailure(file, null, 'No — {reason}', 'Empty.')).toBe('No — ?.');
  });
  it('says an empty file is empty, whatever the error', () => {
    expect(readFailure(new File([], 'a.mov'), new Error('boom'), 'No — {reason}', 'Empty.', 'Hint.')).toBe('Empty.');
  });
});
