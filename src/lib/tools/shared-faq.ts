import type { Lang } from '../../i18n';
import type { FaqEntry } from '../tools';

/**
 * Answers several tool pages share, written once and added after each page's own FAQ.
 *
 * OLD_SAFARI: these tools decode sound with WebCodecs' AudioDecoder, which Safari has from version 26.
 * Checked on 25 Dec 2026 by a walk with AudioDecoder and AudioEncoder removed: every other sound tool
 * still worked through decodeAudioData. Rustam, 2026-12-25: say so on the pages, do not support it.
 *
 * COPIED_CUT: the fast cut copies packets from the keyframe before the in-point, so the file keeps what
 * was cut off just before it. Rustam, 2026-12-25: keep the fast copy and say this plainly.
 */
const OLD_SAFARI: Record<Lang, FaqEntry> = {
  en: { q: 'Does it work in older Safari?', a: 'No. It needs Safari 26 or newer: Safari 18 and older cannot decode MP3, M4A or the sound of a video for this tool, and every browser on an iPhone has the same limit until iOS is updated. On a computer, current Chrome and Edge work.' },
  ru: { q: 'Работает ли в старом Safari?', a: 'Нет, нужен Safari 26 или новее. Safari 18 и старше не может раскодировать для этого инструмента MP3, M4A и звук видео, и на iPhone то же ограничение у любого браузера, пока не обновлена iOS. На компьютере подойдут свежие Chrome и Edge.' },
  es: { q: '¿Funciona en un Safari antiguo?', a: 'No. Necesita Safari 26 o posterior: Safari 18 y anteriores no pueden decodificar para esta herramienta MP3, M4A ni el sonido de un vídeo, y en un iPhone todos los navegadores tienen el mismo límite hasta que se actualice iOS. En un ordenador sirven las versiones actuales de Chrome y Edge.' },
  pt: { q: 'Funciona em um Safari antigo?', a: 'Não. Precisa do Safari 26 ou mais novo: o Safari 18 e anteriores não conseguem decodificar MP3, M4A nem o som de um vídeo para esta ferramenta, e no iPhone todos os navegadores têm o mesmo limite até o iOS ser atualizado. No computador, as versões atuais do Chrome e do Edge funcionam.' },
  id: { q: 'Apakah berfungsi di Safari lama?', a: 'Tidak. Alat ini memerlukan Safari 26 atau yang lebih baru: Safari 18 dan sebelumnya tidak bisa mendekode MP3, M4A, atau suara video untuk alat ini, dan di iPhone semua peramban punya batas yang sama sampai iOS diperbarui. Di komputer, Chrome dan Edge terbaru bisa dipakai.' },
  tr: { q: 'Eski Safari’de çalışır mı?', a: 'Hayır. Safari 26 veya daha yenisi gerekir: Safari 18 ve öncesi bu araç için MP3, M4A ya da bir videonun sesini çözemez; iPhone’da iOS güncellenene kadar bütün tarayıcılarda aynı sınır vardır. Bilgisayarda güncel Chrome ve Edge çalışır.' },
  ar: { q: 'هل تعمل في إصدارات Safari القديمة؟', a: 'لا. تحتاج إلى Safari 26 أو أحدث: لا يستطيع Safari 18 وما قبله فكّ ترميز MP3 أو M4A أو صوت الفيديو لهذه الأداة، وعلى iPhone ينطبق الحدّ نفسه على كل المتصفحات إلى أن يُحدَّث iOS. وعلى الكمبيوتر يعمل Chrome وEdge الحديثان.' },
};

const COPIED_CUT: Record<Lang, FaqEntry> = {
  en: { q: 'Is anything from before the cut left in the file?', a: 'It can be. The fast cut copies the picture, and a copy can begin only at a keyframe, so the file may hold up to several seconds from before your cut. Players skip them, but they are still in the file and some programs show them. If that part must not be there, use the trimmer in its "Re-encode" mode: it writes only the frames you selected.' },
  ru: { q: 'Остаётся ли в файле что-то до точки реза?', a: 'Может остаться. Быстрый рез копирует картинку, а копия начинается только с ключевого кадра, поэтому в файле может быть до нескольких секунд перед резом. Плееры их пропускают, но они остаются в файле, и некоторые программы их показывают. Если этого куска там быть не должно, возьмите обрезку в режиме «Перекодировать»: она записывает только выбранные кадры.' },
  es: { q: '¿Queda en el archivo algo de antes del corte?', a: 'Puede quedar. El corte rápido copia la imagen, y una copia solo puede empezar en un fotograma clave, así que el archivo puede contener hasta varios segundos anteriores al corte. Los reproductores los saltan, pero siguen en el archivo y algunos programas los muestran. Si esa parte no debe estar, usa el recortador en el modo «Recodificar»: escribe solo los fotogramas elegidos.' },
  pt: { q: 'Fica no arquivo algo de antes do corte?', a: 'Pode ficar. O corte rápido copia a imagem, e uma cópia só pode começar num quadro-chave, então o arquivo pode conter até alguns segundos anteriores ao corte. Os players pulam essa parte, mas ela continua no arquivo e alguns programas a mostram. Se ela não pode estar lá, use o cortador no modo «Recodificar»: ele grava só os quadros escolhidos.' },
  id: { q: 'Apakah ada bagian sebelum potongan yang tertinggal di berkas?', a: 'Bisa ada. Potongan cepat menyalin gambar, dan salinan hanya bisa dimulai dari bingkai kunci, jadi berkas dapat memuat hingga beberapa detik sebelum titik potong. Pemutar melewatinya, tetapi bagian itu tetap ada di berkas dan sebagian program menampilkannya. Bila bagian itu tidak boleh ada, pakai pemotong dalam mode «Kode ulang»: hanya bingkai pilihan Anda yang ditulis.' },
  tr: { q: 'Dosyada kesimden önceki kısımdan bir şey kalır mı?', a: 'Kalabilir. Hızlı kesim görüntüyü kopyalar ve kopya yalnızca bir anahtar kareden başlayabilir; bu yüzden dosyada kesimden önceki birkaç saniye bulunabilir. Oynatıcılar bu kısmı atlar, ama dosyada durur ve bazı programlar onu gösterir. O kısmın orada olmaması gerekiyorsa kesme aracını «Yeniden kodla» kipinde kullanın: yalnızca seçtiğiniz kareleri yazar.' },
  ar: { q: 'هل يبقى في الملف شيء مما قبل القص؟', a: 'قد يبقى. القص السريع ينسخ الصورة، ولا تبدأ النسخة إلا من إطار مفتاحي، فقد يحتوي الملف على ثوانٍ عدة مما قبل نقطة القص. تتجاوزها المشغّلات، لكنها تبقى في الملف وتعرضها بعض البرامج. إن كان يجب ألا يبقى ذلك الجزء، فاستخدم أداة القص في وضع «إعادة ترميز»: فهي تكتب الإطارات التي اخترتها وحدها.' },
};

const NEEDS_AUDIO_DECODER = [
  'audio-cutter', 'normalize-audio', 'video-volume-booster', 'audio-converter', 'video-to-mp3', 'add-music-to-video', 'add-christmas-music-to-video',
];
const CUTS_BY_COPY = ['video-trimmer', 'video-splitter'];

/** What to add after the page's own questions. */
export const sharedFaq = (slug: string, lang: Lang): FaqEntry[] => [
  ...(CUTS_BY_COPY.includes(slug) ? [COPIED_CUT[lang]] : []),
  ...(NEEDS_AUDIO_DECODER.includes(slug) ? [OLD_SAFARI[lang]] : []),
];
