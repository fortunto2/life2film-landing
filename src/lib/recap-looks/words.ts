/**
 * The looks of the year film as the person sees them: the name under the moving picture, and the lines the
 * page writes on the film until they write their own. `{y}` is the film's year, `{next}` the one after it.
 */
import type { Lang } from '../../i18n';
import type { Look } from './index';

/** `months` is the film the page always made (holiday-video-maker), the others are recap-looks. */
export type LookId = Look | 'months';

export interface LookWords {
  /** Under the moving picture; short enough for a quarter of a phone's width. */
  name: string;
  /** What comes out, in one line under the four pictures. */
  about: string;
  /** The label of the first field: a title on some looks, the opening line on others. */
  label: string;
  line: string;
  /** Empty: this look has no closing line, and the page hides the field. */
  end: string;
}

type Table = { pick: string } & Record<LookId, LookWords>;

export const LOOK_WORDS: Partial<Record<Lang, Table>> = {
  en: {
    pick: 'Pick a look',
    day: { name: 'A random day', about: 'One line from you, then one ordinary shot from every month. About 15 seconds.', label: 'Opening line', line: 'I thought I did nothing this year', end: 'See you in {next}' },
    wall: { name: 'Wall of the year', about: 'A small print on every beat, then the camera pulls out and the whole year hangs on one wall.', label: 'Title over the wall', line: 'Our {y}', end: '' },
    turn: { name: '{y} → {next}', about: 'Fly through your pictures while the days of the year count up; then the number rolls over on the beat.', label: 'Opening line', line: 'One more year of us', end: 'Happy New Year' },
    months: { name: 'Month by month', about: 'Up to 30 shots, about a minute, the name of each month as it begins.', label: 'Title on the first shot', line: 'Our {y}', end: 'See you in {next}' },
  },
  ru: {
    pick: 'Выберите вид фильма',
    day: { name: 'Обычный день', about: 'Ваша фраза, а потом по одному обычному кадру из каждого месяца. Секунд пятнадцать.', label: 'Фраза в начале', line: 'Казалось, за год ничего не случилось', end: 'До встречи в {next}-м' },
    wall: { name: 'Стена года', about: 'На каждую долю маленький снимок, потом камера отъезжает, и весь год висит на одной стене.', label: 'Надпись над стеной', line: 'Наш {y}-й', end: '' },
    turn: { name: '{y} → {next}', about: 'Полёт сквозь ваши снимки, дни года бегут на счётчике, и под музыку сменяется цифра года.', label: 'Фраза в начале', line: 'Ещё один наш год', end: 'С Новым годом!' },
    months: { name: 'По месяцам', about: 'До 30 кадров, около минуты, с названием каждого месяца в его начале.', label: 'Надпись на первом кадре', line: 'Наш {y}-й', end: 'До встречи в {next}-м' },
  },
  es: {
    pick: 'Elige un estilo',
    day: { name: 'Un día cualquiera', about: 'Una frase tuya y luego una toma normal de cada mes. Unos 15 segundos.', label: 'Frase del principio', line: 'Creía que este año no había hecho nada', end: 'Nos vemos en {next}' },
    wall: { name: 'El muro del año', about: 'Una foto pequeña con cada golpe de la música; luego la cámara se aleja y todo el año cuelga en una pared.', label: 'Título sobre el muro', line: 'Nuestro {y}', end: '' },
    turn: { name: '{y} → {next}', about: 'Un vuelo entre tus fotos mientras se cuentan los días del año; al final, el número cambia con la música.', label: 'Frase del principio', line: 'Otro año nuestro', end: 'Feliz Año Nuevo' },
    months: { name: 'Mes a mes', about: 'Hasta 30 tomas, cerca de un minuto, con el nombre de cada mes al empezar.', label: 'Título en la primera toma', line: 'Nuestro {y}', end: 'Nos vemos en {next}' },
  },
  pt: {
    pick: 'Escolha um estilo',
    day: { name: 'Um dia qualquer', about: 'Uma frase sua e depois uma cena comum de cada mês. Uns 15 segundos.', label: 'Frase de abertura', line: 'Achei que não tinha feito nada este ano', end: 'Nos vemos em {next}' },
    wall: { name: 'O mural do ano', about: 'Uma foto pequena a cada batida; depois a câmera se afasta e o ano inteiro fica num só mural.', label: 'Título sobre o mural', line: 'O nosso {y}', end: '' },
    turn: { name: '{y} → {next}', about: 'Um voo entre as suas fotos enquanto os dias do ano são contados; no fim, o número vira na batida.', label: 'Frase de abertura', line: 'Mais um ano nosso', end: 'Feliz Ano Novo' },
    months: { name: 'Mês a mês', about: 'Até 30 cenas, cerca de um minuto, com o nome de cada mês no começo dele.', label: 'Título na primeira cena', line: 'O nosso {y}', end: 'Nos vemos em {next}' },
  },
};

/** The looks the page offers, in this order; the first one is chosen. */
export const OFFERED: LookId[] = ['day', 'wall', 'turn', 'months'];

export const lookWords = (lang: Lang): Table => LOOK_WORDS[lang] ?? LOOK_WORDS.en!;

/**
 * `{y}` and `{next}` filled in. A film of two years («2025–2026») has no «-й» in Russian, and no «January to
 * December»: its label stands as it is.
 */
export function yearly(text: string, year: { label: string; last: number }): string {
  return text.replace(year.label.includes('–') ? /\{y\}(-й)?/ : '{y}', year.label).replace('{next}', String(year.last + 1));
}
