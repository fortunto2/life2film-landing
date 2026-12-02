import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropHover, showStatus } from './tool-dom';

/** The three elements ToolStatus.astro renders, as plain objects: vitest runs without a DOM. */
function fakePage() {
  const classes = new Set<string>();
  const nodes = {
    status: { hidden: true, classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } },
    statusText: { textContent: '' },
    fill: { style: { width: '' } },
  };
  vi.stubGlobal('document', { getElementById: (id: string) => nodes[id as keyof typeof nodes] ?? null });
  return { nodes, classes };
}

afterEach(() => vi.unstubAllGlobals());

describe('showStatus', () => {
  it('reveals the line, writes the message and moves the bar', () => {
    const { nodes, classes } = fakePage();
    showStatus('Encoding — 42%', 0.42);
    expect(nodes.status.hidden).toBe(false);
    expect(nodes.statusText.textContent).toBe('Encoding — 42%');
    expect(nodes.fill.style.width).toBe('42%');
    expect(classes.has('err')).toBe(false);
  });
  it('leaves the bar where it was when no fraction is given', () => {
    const { nodes } = fakePage();
    showStatus('half', 0.5);
    showStatus('still half');
    expect(nodes.fill.style.width).toBe('50%');
  });
  it('marks an error and clears the mark on the next ordinary message', () => {
    const { classes } = fakePage();
    showStatus('Could not read that file.', 1, true);
    expect(classes.has('err')).toBe(true);
    showStatus('clip.mp4');
    expect(classes.has('err')).toBe(false);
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
