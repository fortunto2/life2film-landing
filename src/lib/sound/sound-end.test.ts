import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { savedLine } from './sound-end';
import { STATUS } from '../tools-i18n';

afterEach(() => vi.unstubAllGlobals());

describe('the line beside «Saved» when the sound ends early', () => {
  it.each(Object.entries(STATUS))('%s: names the second', (_lang, strings) => {
    vi.stubGlobal('document', { getElementById: () => ({ dataset: { strings: JSON.stringify(strings) } }) });
    const line = savedLine('Saved.', { soundEndsAt: 83 });
    expect(line.startsWith('Saved. ')).toBe(true);
    expect(line).toContain('1:23');
    expect(line).not.toContain('{');
    const starts = savedLine('Saved.', { soundStartsAt: 83 });
    expect(starts).toContain('1:23');
    expect(starts).not.toBe(line);
    expect(savedLine('Saved.', { soundEndsAt: 0 })).toContain('0:00');
  });

  it('is not there for a film whose sound was read whole', () => {
    expect(savedLine('Saved.', {})).toBe('Saved.');
  });

  it('every tool on redraw, ranges or the background renderer passes its result through it', () => {
    const dir = 'src/components/tools/';
    const renders = /from '..\/..\/lib\/(fade|border|progress-bar|snow|cut-section|video-background)'/;
    const tools = readdirSync(dir).filter((f) => f.endsWith('.astro') && renders.test(readFileSync(dir + f, 'utf8')));
    expect(tools).toHaveLength(6);
    const silent = tools.filter((f) => !/status\(savedLine\(.*, (r|\{ soundEndsAt \})\), 1\);/.test(readFileSync(dir + f, 'utf8')));
    expect(silent).toEqual([]);
  });
});
