/**
 * One-shot migration of life2film's component CSS onto the theme (DESIGN.md), kept in the repo as
 * /swiftui-design-system advises: the rule is code, and a rerun changes nothing.
 *   node scripts/design-codemod.mjs           # dry run: counts per rule
 *   node scripts/design-codemod.mjs --write
 * - colours with one role become their token (prose text, code well, strong line);
 * - border-radius px → the Tailwind radius step, nearest, ties up (10 → 12, 14 → 16);
 * - font-size px → the type step at or below (landing-gen: 15 → 14, 19 → 18), never under xs.
 * clamp() headings, #000/#fff (video black, text on colour) and src/styles/ are left alone.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HEX = {
  '#cfcfd6': 'var(--color-fg-soft)', '#b9b9c4': 'var(--color-fg-soft)',
  '#08080a': 'var(--color-surface-overlay)', '#0a0a0d': 'var(--color-surface-overlay)', '#0b0b0e': 'var(--color-surface-overlay)', '#16161b': 'var(--color-surface-overlay)', '#17171c': 'var(--color-surface-overlay)',
  '#33333d': 'var(--color-line-strong)', '#2a2a33': 'var(--color-line-strong)',
};
const RADII = [[2, 'xs'], [4, 'sm'], [6, 'md'], [8, 'lg'], [12, 'xl'], [16, '2xl'], [24, '3xl'], [32, '4xl']];
const TEXT = [[12, 'xs'], [14, 'sm'], [16, 'base'], [18, 'lg'], [20, 'xl'], [24, '2xl'], [30, '3xl'], [36, '4xl'], [48, '5xl'], [60, '6xl']];

export const radius = (px) => {
  if (px >= 100) return '9999px';
  if (px === 0) return '0';
  const [, n] = RADII.reduce((b, c) => (Math.abs(c[0] - px) < Math.abs(b[0] - px) || (Math.abs(c[0] - px) === Math.abs(b[0] - px) && c[0] > b[0]) ? c : b));
  return `var(--radius-${n})`;
};
export const text = (px) => { const s = [...TEXT].reverse().find(([v]) => v <= px) ?? TEXT[0]; return `var(--text-${s[1]})`; };

export function migrate(src) {
  const hits = {};
  const hit = (k) => (hits[k] = (hits[k] ?? 0) + 1);
  let out = src.replace(/#(?:cfcfd6|b9b9c4|08080a|0a0a0d|0b0b0e|16161b|17171c|33333d|2a2a33)\b/gi, (m) => (hit('colour role'), HEX[m.toLowerCase()]));
  out = out.replace(/border-radius:\s*([^;}"]+)/g, (m, v) => m.replace(v, v.replace(/(\d+(?:\.\d+)?)px/g, (_, n) => (hit('radius'), radius(+n)))));
  out = out.replace(/font-size:\s*(\d+(?:\.\d+)?)px/g, (_, n) => (hit('font-size'), `font-size: ${text(+n)}`));
  out = out.replace(/font-size:\s*(\d*\.\d+)rem/g, (_, n) => (hit('font-size'), `font-size: ${text(+n * 16)}`));
  return { out, hits };
}

function* files(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (!['styles', 'content'].includes(f)) yield* files(p); }
    else if (/\.(astro|css)$/.test(f)) yield p;
  }
}

if (process.argv[1]?.endsWith('design-codemod.mjs')) {
  const write = process.argv.includes('--write');
  const total = {}; let n = 0;
  for (const f of files('src')) {
    const s = readFileSync(f, 'utf8'); const { out, hits } = migrate(s);
    if (out === s) continue;
    n++; for (const [k, v] of Object.entries(hits)) total[k] = (total[k] ?? 0) + v;
    if (write) writeFileSync(f, out);
  }
  console.log(`${write ? 'wrote' : 'dry run'}: ${n} files`, total);
}
