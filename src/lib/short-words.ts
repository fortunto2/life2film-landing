// Labels of the shared film player (superduper-site-kit ToolShort) per site language; English is the kit's default.
export const SHORT_WORDS = {
  ru: { soundHint: 'Нажмите для звука', downloadLabel: 'Скачать', shareLabel: 'Поделиться' },
  es: { soundHint: 'Toca para el sonido', downloadLabel: 'Descargar', shareLabel: 'Compartir' },
  pt: { soundHint: 'Toque para som', downloadLabel: 'Baixar', shareLabel: 'Compartilhar' },
  id: { soundHint: 'Ketuk untuk suara', downloadLabel: 'Unduh', shareLabel: 'Bagikan' },
  tr: { soundHint: 'Ses için dokunun', downloadLabel: 'İndir', shareLabel: 'Paylaş' },
  ar: { soundHint: 'اضغط للصوت', downloadLabel: 'تنزيل', shareLabel: 'مشاركة' },
} as Record<string, { soundHint: string; downloadLabel: string; shareLabel: string }>;
