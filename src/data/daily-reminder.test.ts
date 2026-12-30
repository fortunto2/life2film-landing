import { describe, expect, it } from 'vitest';
import type { Lang } from '../i18n';
import { REMINDER, fold, googleUrl, icsFile, reminderPage } from './daily-reminder';

const LANGS = Object.keys(REMINDER) as Lang[];

describe('the 2027 daily reminder', () => {
  it.each(LANGS)('%s: every line of the calendar file is short enough and reads back whole', (lang) => {
    const file = icsFile(lang);
    const lines = file.split('\r\n');
    expect(Math.max(...lines.map((l) => new TextEncoder().encode(l).length))).toBeLessThanOrEqual(75);
    expect(file.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    const whole = file.replaceAll('\r\n ', '');
    expect(whole).toContain(`URL:${reminderPage(lang)}`);
    expect(whole).toContain('DTSTART:20270101T200000\r\n'); // no zone: 20:00 wherever the phone is
    expect(whole).toContain('RRULE:FREQ=DAILY;COUNT=365\r\n');
  });
  it('folds between characters, not inside one', () => {
    expect(fold('я'.repeat(60)).replaceAll('\r\n ', '')).toBe('я'.repeat(60));
  });
  it.each(LANGS)('%s: Google gets the same event', (lang) => {
    const q = new URL(googleUrl(lang)).searchParams;
    expect(q.get('text')).toBe(REMINDER[lang]!.event);
    expect(q.get('recur')).toBe('RRULE:FREQ=DAILY;COUNT=365');
    expect(q.get('details')).toContain(reminderPage(lang));
  });
});
