import type { Lang } from '../i18n';

/**
 * Every article on the site (blog posts and guides) in one list: which topic it sits under on the
 * hub, and which tools it is about. The only place this is written down: the hub groups by `topic`,
 * an article shows its `tools` beside the text, and a tool page lists the articles that name it.
 *
 * Rustam, 2026-12-10: the blog and the guides were two homes with two menu items, and the articles
 * linked 4 of 52 tools, so a reader never learned the tools exist. The first tool is the one the
 * article is mostly about; a tool the text links inline must be in the list (articles.test.ts).
 */
/** The guides, the pillar first, then the spokes. Same slugs in every locale (src/content/guides/<lang>/). */
export const GUIDE_SLUGS = [
  'edit-video-with-ai-agents',
  'edit-video-with-claude-code',
  'edit-video-with-chatgpt-codex',
  // Russian only: the English reader has blog/year-in-review-video-iphone (2026-12-10 site experiment).
  'year-in-review-video',
  // Russian and Turkish only: the New Year film as a greeting and a holiday recap (2026-12-12 site experiment).
  'new-year-video',
  // English, Spanish and Portuguese only: the year as a Christmas greeting, the app's 1-24 Dec row (2026-12-17 site experiment).
  'christmas-greeting-video',
] as const;
/** The agent guides: the pillar and its spokes, under the agents topic. */
const AGENT_GUIDES: GuideSlug[] = ['edit-video-with-ai-agents', 'edit-video-with-claude-code', 'edit-video-with-chatgpt-codex'];
export type GuideSlug = (typeof GUIDE_SLUGS)[number];

export type Topic = 'life-films' | 'beat' | 'agents' | 'how-it-works';

export interface Article {
  /** `blog/<id>` or `guides/<slug>` (a guide exists per locale under the same slug). */
  key: string;
  topic: Topic;
  tools: string[];
}

export const TOPICS: { id: Topic; name: string; note: string }[] = [
  { id: 'life-films', name: 'A day, a trip, a year as a film', note: 'Recaps, birthdays, a first year, the holidays: from the clips already on your phone.' },
  { id: 'beat', name: 'Cutting to the beat', note: 'Where cuts belong in a song, and which tools place them for you.' },
  { id: 'agents', name: 'Edit video with AI agents', note: 'Claude Code, ChatGPT and Codex cutting your own footage: what to install, what to say.' },
  { id: 'how-it-works', name: 'How Life2Film works', note: 'The presets, and where your footage goes while it is edited.' },
];

const AGENT_TOOLS = ['video-splitter', 'scene-detector', 'bpm-detector', 'video-to-frames', 'auto-montage'];

export const ARTICLES: Article[] = [
  { key: 'blog/year-in-review-video-iphone', topic: 'life-films', tools: ['year-recap-video-maker', 'one-second-a-day-video-maker', 'auto-montage', 'photos-to-video', 'video-collage', 'add-music-to-video', 'bpm-detector'] },
  { key: 'blog/travel-recap-video-app', topic: 'life-films', tools: ['travel-video-maker', 'travel-map-video', 'auto-montage', 'add-music-to-video', 'video-splitter', 'bpm-detector'] },
  { key: 'blog/baby-first-year-video-montage', topic: 'life-films', tools: ['photos-to-video', 'auto-montage', 'video-collage', 'video-to-frames', 'add-text-to-video'] },
  { key: 'blog/birthday-video-montage-from-your-phone', topic: 'life-films', tools: ['auto-montage', 'photos-to-video', 'add-music-to-video', 'bpm-detector', 'video-to-frames'] },
  { key: 'blog/christmas-video-montage', topic: 'life-films', tools: ['holiday-video-maker', 'add-christmas-music-to-video', 'auto-montage', 'photos-to-video', 'add-music-to-video', 'add-text-to-video', 'bpm-detector'] },
  { key: 'blog/video-christmas-card', topic: 'life-films', tools: ['holiday-video-maker', 'add-christmas-music-to-video', 'auto-montage', 'photos-to-video', 'add-music-to-video', 'video-compressor'] },
  { key: 'blog/christmas-slideshow-iphone', topic: 'life-films', tools: ['holiday-video-maker', 'add-christmas-music-to-video', 'photos-to-video', 'auto-montage', 'bpm-detector', 'add-music-to-video'] },
  { key: 'blog/family-christmas-video-ideas', topic: 'life-films', tools: ['holiday-video-maker', 'add-christmas-music-to-video', 'auto-montage', 'photos-to-video', 'video-collage', 'add-music-to-video'] },
  { key: 'blog/year-in-review-video-ideas', topic: 'life-films', tools: ['year-recap-video-maker', 'photo-dump-video-maker', 'one-second-a-day-video-maker', 'auto-montage', 'photos-to-video', 'video-collage', 'bpm-detector'] },
  { key: 'blog/make-your-own-memories-video-iphone', topic: 'life-films', tools: ['photo-dump-video-maker', 'photos-to-video', 'auto-montage', 'add-music-to-video', 'bpm-detector'] },
  { key: 'blog/google-photos-highlight-video', topic: 'life-films', tools: ['auto-montage', 'photos-to-video', 'add-music-to-video', 'video-splitter'] },
  { key: 'blog/cut-video-to-the-beat', topic: 'beat', tools: ['auto-montage', 'bpm-detector', 'tap-tempo', 'scene-detector', 'video-splitter'] },
  { key: 'blog/auto-beat-sync-apps', topic: 'beat', tools: ['auto-montage', 'bpm-detector', 'tap-tempo', 'scene-detector'] },
  { key: 'blog/automatic-montage-tools', topic: 'beat', tools: ['auto-montage', 'scene-detector', 'video-splitter', 'merge-videos'] },
  { key: 'blog/gopro-quik-alternative-iphone', topic: 'beat', tools: ['auto-montage', 'video-speed', 'add-music-to-video', 'merge-videos'] },
  { key: 'guides/year-in-review-video', topic: 'life-films', tools: ['year-recap-video-maker', 'auto-montage', 'photos-to-video', 'bpm-detector'] },
  { key: 'guides/new-year-video', topic: 'life-films', tools: ['year-recap-video-maker', 'holiday-video-maker', 'auto-montage', 'photos-to-video', 'bpm-detector'] },
  { key: 'guides/christmas-greeting-video', topic: 'life-films', tools: ['holiday-video-maker', 'auto-montage', 'photos-to-video', 'bpm-detector'] },
  ...AGENT_GUIDES.map((slug) => ({ key: `guides/${slug}`, topic: 'agents' as Topic, tools: AGENT_TOOLS })),
  { key: 'blog/life2film-presets', topic: 'how-it-works', tools: ['auto-montage', 'video-splitter', 'auto-subtitles'] },
  { key: 'blog/where-your-footage-goes', topic: 'how-it-works', tools: ['video-compressor', 'video-info', 'video-converter', 'auto-montage'] },
];

export const articleOf = (key: string): Article | undefined => ARTICLES.find((a) => a.key === key);

/** The articles that name `slug`, the ones mostly about it first. */
export const articlesAbout = (slug: string): Article[] =>
  ARTICLES.filter((a) => a.tools.includes(slug)).sort((a, b) => a.tools.indexOf(slug) - b.tools.indexOf(slug));

/** The hub's words outside the article titles, per locale. Blog posts are English only. */
export const HUB_UI: Record<Lang, { title: string; desc: string; lede: string; tools: string; toolsAll: string; inEnglish: string; elsewhere: string }> = {
  en: {
    title: 'Blog and guides — Life2Film',
    desc: 'Articles on turning your clips into films: a day, a trip or a year, cutting to the beat, editing with AI agents. With free tools that run in the browser.',
    lede: 'How to turn the clips on your phone into films: a day, a trip, a year. Every article links the free tools that do the job in your browser, nothing uploaded.',
    tools: 'Free tools for this',
    toolsAll: 'All {n} tools',
    inEnglish: 'In English',
    elsewhere: 'On our other sites',
  },
  ru: {
    title: 'Блог и гайды — Life2Film',
    desc: 'Статьи о том, как сделать фильм из своих клипов: день, поездка, год, монтаж в бит, монтаж с ИИ-агентами. С бесплатными инструментами в браузере.',
    lede: 'Как сделать фильм из клипов на телефоне. В каждой статье ссылки на бесплатные инструменты, которые работают в браузере и ничего не загружают.',
    tools: 'Бесплатные инструменты',
    toolsAll: 'Все {n} инструментов',
    inEnglish: 'На английском',
    elsewhere: 'На других наших сайтах',
  },
  es: {
    title: 'Blog y guías — Life2Film',
    desc: 'Artículos para convertir tus clips en películas: un día, un viaje, un año, montaje al ritmo, edición con agentes de IA. Con herramientas gratis en el navegador.',
    lede: 'Cómo convertir los clips de tu teléfono en películas. Cada artículo enlaza las herramientas gratis que lo hacen en tu navegador, sin subir nada.',
    tools: 'Herramientas gratis',
    toolsAll: 'Las {n} herramientas',
    inEnglish: 'En inglés',
    elsewhere: 'En nuestros otros sitios',
  },
  pt: {
    title: 'Blog e guias — Life2Film',
    desc: 'Artigos para transformar seus clipes em filmes: um dia, uma viagem, um ano, corte no ritmo, edição com agentes de IA. Com ferramentas grátis no navegador.',
    lede: 'Como transformar os clipes do celular em filmes. Cada artigo leva às ferramentas grátis que fazem isso no navegador, sem enviar nada.',
    tools: 'Ferramentas grátis',
    toolsAll: 'Todas as {n} ferramentas',
    inEnglish: 'Em inglês',
    elsewhere: 'Em nossos outros sites',
  },
  id: {
    title: 'Blog dan panduan — Life2Film',
    desc: 'Artikel tentang mengubah klip menjadi film: sehari, perjalanan, setahun, potong sesuai ketukan, edit dengan agen AI. Dengan alat gratis di browser.',
    lede: 'Cara mengubah klip di ponsel menjadi film. Setiap artikel menautkan alat gratis yang bekerja di browser, tanpa mengunggah apa pun.',
    tools: 'Alat gratis',
    toolsAll: 'Semua {n} alat',
    inEnglish: 'Dalam bahasa Inggris',
    elsewhere: 'Di situs kami yang lain',
  },
  tr: {
    title: 'Blog ve rehberler — Life2Film',
    desc: 'Kliplerinizi filme dönüştürmek üzerine yazılar: bir gün, bir gezi, bir yıl, ritme göre kurgu, yapay zekâ ajanlarıyla kurgu. Tarayıcıda ücretsiz araçlarla.',
    lede: 'Telefondaki klipleri filme dönüştürmenin yolları. Her yazı, işi tarayıcıda yapan ve hiçbir şey yüklemeyen ücretsiz araçlara bağlanır.',
    tools: 'Ücretsiz araçlar',
    toolsAll: '{n} aracın tümü',
    inEnglish: 'İngilizce',
    elsewhere: 'Diğer sitelerimizde',
  },
  ar: {
    title: 'المدونة والأدلة — Life2Film',
    desc: 'مقالات عن تحويل مقاطعك إلى أفلام: يوم أو رحلة أو عام، والمونتاج على الإيقاع، والتحرير بوكلاء الذكاء الاصطناعي. مع أدوات مجانية في المتصفح.',
    lede: 'كيف تحوّل مقاطع هاتفك إلى أفلام. كل مقال يربط بأدوات مجانية تعمل في المتصفح دون رفع أي شيء.',
    tools: 'أدوات مجانية',
    toolsAll: 'كل الأدوات ({n})',
    inEnglish: 'بالإنجليزية',
    elsewhere: 'على مواقعنا الأخرى',
  },
};
