/**
 * «2027, one second a day» (2026-12-30 site experiment): a daily calendar reminder that brings a person
 * back to our maker with the clips already shot. One table for the calendar file (`/reminder/<lang>.ics`),
 * the Google Calendar link, the home page card and the line under the makers.
 *
 * When 2027 is well under way this reads oddly: after 31 January 2027 drop it or move it to «from today».
 */
import type { Lang } from '../i18n';
import { toolPath } from '../lib/tools/index';

const SITE = 'https://life2film.com';

interface Reminder {
  title: string;
  about: string;
  ics: string;
  google: string;
  /** The calendar entry itself. */
  event: string;
  note: string;
}

export const REMINDER: Partial<Record<Lang, Reminder>> = {
  en: {
    title: '2027, one second a day', about: 'Film one second every evening, and next New Year you have a six-minute film of 2027. The calendar reminds you at 8 pm; move or delete it any time.',
    ics: 'Apple Calendar, Outlook', google: 'Google Calendar',
    event: 'Film one second of today', note: 'One second is enough: a face, a table, the way home. To join the days into a film, any time:',
  },
  ru: {
    title: '2027-й: секунда в день', about: 'Снимайте секунду каждый вечер, и к следующему Новому году у вас будет шестиминутный фильм о 2027-м. Календарь напомнит в 20:00, время можно сменить, напоминание удалить.',
    ics: 'Календарь Apple, Outlook', google: 'Google Календарь',
    event: 'Снять секунду сегодняшнего дня', note: 'Хватит одной секунды: лицо, стол, дорога домой. Соединить дни в фильм можно в любой момент:',
  },
  es: {
    title: '2027, un segundo al día', about: 'Graba un segundo cada noche y el próximo Año Nuevo tendrás una película de seis minutos de tu 2027. El calendario te avisa a las 20:00; cámbialo o bórralo cuando quieras.',
    ics: 'Apple Calendar, Outlook', google: 'Google Calendar',
    event: 'Graba un segundo de hoy', note: 'Basta un segundo: una cara, la mesa, el camino a casa. Para unir los días en una película, cuando quieras:',
  },
  pt: {
    title: '2027, um segundo por dia', about: 'Grave um segundo toda noite e no próximo Ano Novo você terá um filme de seis minutos do seu 2027. O calendário lembra às 20h; mude ou apague quando quiser.',
    ics: 'Apple Calendar, Outlook', google: 'Google Agenda',
    event: 'Grave um segundo de hoje', note: 'Um segundo basta: um rosto, a mesa, o caminho de casa. Para juntar os dias em um filme, a qualquer momento:',
  },
};

/** The page the reminder leads to: the second-a-day maker, in Spanish (which has none) the year recap. */
export function reminderPage(lang: Lang): string {
  const slug = lang === 'es' ? 'year-recap-video-maker' : 'one-second-a-day-video-maker';
  return `${SITE}${toolPath(lang, slug)}?utm_source=calendar&utm_medium=reminder&utm_campaign=daily-2027`;
}

export const icsPath = (lang: Lang): string => `/reminder/${lang}.ics`;

const details = (lang: Lang) => `${REMINDER[lang]!.note} ${reminderPage(lang)}`;

export function googleUrl(lang: Lang): string {
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: REMINDER[lang]!.event, details: details(lang),
    dates: '20270101T200000/20270101T200500', recur: 'RRULE:FREQ=DAILY;COUNT=365',
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** RFC 5545: commas, semicolons and backslashes are escaped, lines are folded at 75 bytes. */
const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
export function fold(line: string): string {
  const bytes = new TextEncoder();
  let out = '', width = 0;
  for (const ch of line) {
    const n = bytes.encode(ch).length;
    if (width + n > 74) { out += '\r\n '; width = 1; }
    out += ch;
    width += n;
  }
  return out;
}

/** The calendar file. The time has no zone on purpose: 20:00 wherever the phone is. */
export function icsFile(lang: Lang): string {
  const w = REMINDER[lang]!;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Life2Film//One second a day//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:one-second-a-day-2027-${lang}@life2film.com`, 'DTSTAMP:20261230T000000Z',
    'DTSTART:20270101T200000', 'DURATION:PT5M', 'RRULE:FREQ=DAILY;COUNT=365',
    `SUMMARY:${escape(w.event)}`, `DESCRIPTION:${escape(details(lang))}`, `URL:${reminderPage(lang)}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(w.event)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}
