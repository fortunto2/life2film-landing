import { describe, expect, it, test } from 'vitest';
import { localesFor, toolLangPaths, toolPath } from './tools/index';

describe('toolPath', () => {
  test('links a translated tool in its locale', () => {
    expect(toolPath('ru', 'video-splitter')).toBe('/ru/tools/video-splitter/');
  });
  test('falls back to the English page when the locale has no translation', () => {
    // video-to-frames shipped in en and ru only; es pages used to link to a 404.
    expect(toolPath('es', 'video-to-frames')).toBe('/tools/video-to-frames/');
  });
  test('English is always the plain path', () => {
    expect(toolPath('en', 'video-to-frames')).toBe('/tools/video-to-frames/');
  });
});

describe('toolLangPaths', () => {
  it('lists exactly the locales that have the tool translated, never English', () => {
    const langs = toolLangPaths('video-trimmer').map((p) => p.params.lang);
    expect(langs).toEqual(localesFor('video-trimmer').filter((l) => l !== 'en'));
    expect(langs).toContain('ru');
    expect(langs).not.toContain('en');
  });
  it('gives each path its lang as a prop, and nothing for an unknown tool', () => {
    for (const p of toolLangPaths('video-trimmer')) expect(p.props.lang).toBe(p.params.lang);
    expect(toolLangPaths('no-such-tool')).toEqual([]);
  });
});
