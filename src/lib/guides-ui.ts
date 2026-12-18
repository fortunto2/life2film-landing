import type { Lang } from '../i18n';

/** Words around the guides, per locale: the hub heading of their topic and «Home» in breadcrumbs. */
export const GUIDES_UI: Record<Lang, { agents: string; home: string }> = {
  en: { agents: 'Guides: edit video with AI assistants', home: 'Home' },
  es: { agents: 'Guías: editar video con asistentes de IA', home: 'Inicio' },
  pt: { agents: 'Guias: editar vídeo com assistentes de IA', home: 'Início' },
  id: { agents: 'Panduan: edit video dengan asisten AI', home: 'Beranda' },
  ar: { agents: 'أدلة: مونتاج الفيديو بالذكاء الاصطناعي', home: 'الرئيسية' },
  ru: { agents: 'Гайды: монтаж видео нейросетью и ИИ-агентами', home: 'Главная' },
  tr: { agents: 'Rehberler: yapay zeka ile video düzenleme', home: 'Ana sayfa' },
};
