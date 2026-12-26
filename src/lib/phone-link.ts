/**
 * "Send the iPhone link to my email" (functions/api/phone-link.js): someone on a computer, after a
 * tool's result, asks for one email with the App Store link, to open on the phone.
 *
 * One email per request and nothing after it: the site keeps no address, only its hash and the time
 * of sending for two days, so the daily limit holds. The limits stop the form from mailing strangers: one letter per address a
 * day, a few per network a day, a ceiling per day for the whole site.
 */
import { deliverable } from './waitlist';

export const LIMITS = { perAddressHours: 24, perNetworkDay: 3, perSiteDay: 300 } as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG = /^[a-z0-9-]{1,60}$/;
const LANGS = ['en', 'ru', 'es', 'pt', 'id', 'tr', 'ar'] as const;
export type LinkLang = (typeof LANGS)[number];

export interface LinkRequest {
  email: string;
  tool: string;
  lang: LinkLang;
}

export type LinkParsed = { ok: true; request: LinkRequest } | { ok: false; status: 204 | 400; error: string };

export function parseLinkRequest(data: Record<string, unknown>): LinkParsed {
  // The honeypot: a bot that fills it is told it worked, and nothing is sent.
  if (data.website) return { ok: false, status: 204, error: 'honeypot' };
  const email = String(data.email ?? '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, status: 400, error: 'an email address is needed' };
  if (!deliverable(email)) return { ok: false, status: 400, error: 'that address cannot receive mail' };
  const tool = SLUG.test(String(data.tool ?? '')) ? String(data.tool) : '';
  const lang = (LANGS as readonly string[]).includes(String(data.lang)) ? (String(data.lang) as LinkLang) : 'en';
  return { ok: true, request: { email, tool, lang } };
}

/** The App Store campaign token (life2film.com/go/<ct>, at most 40 of [A-Za-z0-9_-]). */
export function ctFor(tool: string): string {
  return `mail-${tool || 'site'}`.slice(0, 40).replace(/-+$/, '');
}

const LETTER: Record<LinkLang, { subject: string; lead: string; cta: string; after: string; why: string }> = {
  en: {
    subject: 'Life2Film for your iPhone',
    lead: 'Here is the link you asked for. Open this email on your iPhone and tap the button.',
    cta: 'Get Life2Film on the App Store',
    after: 'Life2Film automatically turns a whole day of clips into a film on your phone. Your footage stays there.',
    why: 'You asked for this link on life2film.com. It is one email; we will not write again unless you subscribe.',
  },
  ru: {
    subject: 'Life2Film на iPhone',
    lead: 'Вот ссылка, которую вы просили. Откройте это письмо на iPhone и нажмите кнопку.',
    cta: 'Открыть Life2Film в App Store',
    after: 'Life2Film сам собирает на телефоне фильм из роликов за день. Ваши видео остаются на телефоне.',
    why: 'Вы попросили эту ссылку на life2film.com. Это одно письмо, больше писать не будем, если не подпишетесь.',
  },
  es: {
    subject: 'Life2Film para tu iPhone',
    lead: 'Aquí tienes el enlace que pediste. Abre este correo en tu iPhone y toca el botón.',
    cta: 'Ver Life2Film en el App Store',
    after: 'En tu teléfono, Life2Film monta automáticamente una película con los videos de un día. Tus videos se quedan allí.',
    why: 'Pediste este enlace en life2film.com. Es un solo correo; no volveremos a escribir si no te suscribes.',
  },
  pt: {
    subject: 'Life2Film para o seu iPhone',
    lead: 'Aqui está o link que você pediu. Abra este e-mail no iPhone e toque no botão.',
    cta: 'Ver Life2Film na App Store',
    after: 'No celular, o Life2Film monta automaticamente um filme com os clipes do dia. Seus vídeos ficam no aparelho.',
    why: 'Você pediu este link em life2film.com. É um único e-mail; não escreveremos de novo se você não se inscrever.',
  },
  id: {
    subject: 'Life2Film untuk iPhone Anda',
    lead: 'Ini tautan yang Anda minta. Buka email ini di iPhone dan ketuk tombolnya.',
    cta: 'Buka Life2Film di App Store',
    after: 'Life2Film otomatis merangkai klip yang kamu rekam seharian jadi film di ponsel. Videomu tetap di ponsel.',
    why: 'Anda meminta tautan ini di life2film.com. Ini satu email; kami tidak akan menulis lagi kecuali Anda berlangganan.',
  },
  tr: {
    subject: "iPhone'unuz için Life2Film",
    lead: "İstediğiniz bağlantı burada. Bu e-postayı iPhone'da açın ve düğmeye dokunun.",
    cta: "Life2Film'i App Store'da aç",
    after: "Life2Film bir günün videolarını telefonda otomatik olarak filme dönüştürür. Çekimleriniz telefonda kalır.",
    why: "Bu bağlantıyı life2film.com'da istediniz. Tek bir e-posta; abone olmazsanız tekrar yazmayacağız.",
  },
  ar: {
    subject: 'Life2Film لجهاز iPhone',
    lead: 'هذا هو الرابط الذي طلبته. افتح هذه الرسالة على iPhone واضغط على الزر.',
    cta: 'افتح Life2Film في App Store',
    after: 'يجمع Life2Film مقاطع يومك آليًا في فيلم على هاتفك. تبقى لقطاتك على هاتفك.',
    why: 'طلبت هذا الرابط على life2film.com. إنها رسالة واحدة، ولن نكتب مرة أخرى ما لم تشترك.',
  },
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The one email: subject, plain text and a small HTML with one button to life2film.com/go/<ct>. */
export function letterFor(r: LinkRequest): { subject: string; text: string; html: string; url: string } {
  const l = LETTER[r.lang];
  const url = `https://life2film.com/go/${ctFor(r.tool)}`;
  const dir = r.lang === 'ar' ? ' dir="rtl"' : '';
  return {
    subject: l.subject,
    url,
    text: `${l.lead}\n\n${l.cta}: ${url}\n\n${l.after}\n\n${l.why}\n`,
    html:
      `<div${dir} style="font-family:-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.5;max-width:480px">` + // design-gate: allow: email HTML, mail clients have no CSS variables
      `<p>${esc(l.lead)}</p>` +
      `<p><a href="${url}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#111;color:#fff;text-decoration:none;font-weight:600">${esc(l.cta)}</a></p>` + // design-gate: allow: email HTML, mail clients have no CSS variables
      `<p>${esc(l.after)}</p>` +
      `<p style="color:#777;font-size:13px">${esc(l.why)}</p></div>`, // design-gate: allow: email HTML, mail clients have no CSS variables
  };
}
