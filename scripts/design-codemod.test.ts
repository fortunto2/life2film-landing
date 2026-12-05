import { test, expect } from 'vitest';
import { migrate, radius, text } from './design-codemod.mjs';

test('radius: nearest step, ties up; pills stay pills', () => {
  expect([2, 5, 6, 7, 9, 10, 12, 14, 16, 999].map(radius)).toEqual(['var(--radius-xs)', 'var(--radius-md)', 'var(--radius-md)', 'var(--radius-lg)', 'var(--radius-lg)', 'var(--radius-xl)', 'var(--radius-xl)', 'var(--radius-2xl)', 'var(--radius-2xl)', '9999px']);
});
test('font-size: the step at or below, never under xs', () => {
  expect([11, 12.5, 13, 15, 17, 19, 22].map(text)).toEqual(['var(--text-xs)', 'var(--text-xs)', 'var(--text-xs)', 'var(--text-sm)', 'var(--text-base)', 'var(--text-lg)', 'var(--text-xl)']);
});
test('a declaration list, and a rerun changes nothing', () => {
  const src = '.a { border-radius: 0 10px 10px 0; color: #CFCFD6; font-size: 15px; background: #000; } .b { font-size: clamp(34px, 5vw, 48px); }';
  const once = migrate(src).out;
  expect(once).toBe('.a { border-radius: 0 var(--radius-xl) var(--radius-xl) 0; color: var(--color-fg-soft); font-size: var(--text-sm); background: #000; } .b { font-size: clamp(34px, 5vw, 48px); }');
  expect(migrate(once).out).toBe(once);
});
