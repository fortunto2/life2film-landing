import { FILE_LOST_MESSAGE, isFileLost, STALE_PAGE_MESSAGE } from './encode';
import { lastSource } from './source-facts';
import { isStaleChunkError } from './stale-chunk';
import type { Lang } from '../i18n';

/**
 * The sentence a person reads for a failure the browser words as a bare exception, or null when the
 * error already speaks for itself. Tools built on the encoder get this from `describeFailure`; the
 * canvas tools (fade, editor, border, boomerang, ...) hand their errors straight to the shell, and
 * «NotFoundError: A requested file or directory could not be found» reached people raw: 18 events in
 * 7 days to 8 Dec 2026, most from one person on /pt/tools/fade-video/ who ran a file again ~30 s after
 * saving its result, by when the original had moved. AVI picked into a canvas tool read as
 * «UnsupportedInputFormatError» the same way.
 */
export const FORMAT_REFUSED_MESSAGE =
  'Browsers cannot open this kind of file (AVI, MPEG, WMV and some camera formats). Convert it to MP4 (H.264) first, then choose it again.';

/**
 * The browser could not get memory for the whole sound or picture of a long file. Seen raw as
 * «NotSupportedError: Failed to construct 'AudioBuffer': createBuffer(2, 44441600, 48000) failed»
 * (fade-video, 926 s) and «RangeError: Array buffer allocation failed» (audio-joiner, 280 s, Chrome 109)
 * in the 4 days to 12 Dec 2026.
 */
export const OUT_OF_MEMORY_MESSAGE =
  'This file is too long for the memory this browser gives one tab. Close other tabs and try again, or cut it into shorter parts first with the Video Splitter (life2film.com/tools/video-splitter/).';

/**
 * The way out of a memory wall depends on the page. The sentence above sent people on the Video Splitter
 * to the Video Splitter (one person, 1920x1080 on Safari / macOS, 7 times in the 14 days to 28 Dec 2026)
 * and people joining songs to a video tool (audio-joiner, 5 people in 30 days). The joiner holds every
 * song and the result at once, so two rounds need half the memory; other sound tools cut first.
 */
export const OUT_OF_MEMORY_SPLITTER_MESSAGE =
  'This video is too long for the memory this browser gives one tab. Close other tabs and try again, or cut fewer parts at a time.';
export const OUT_OF_MEMORY_JOINER_MESSAGE =
  'These songs together are too long for the memory this browser gives one tab. Close other tabs, or join them in two rounds: half the files first, then that result with the rest.';
export const OUT_OF_MEMORY_SOUND_MESSAGE =
  'This file is too long for the memory this browser gives one tab. Close other tabs and try again, or cut it into shorter parts first with the Audio Cutter (life2film.com/tools/audio-cutter/).';

/** The memory sentence for the page at `path` (any locale prefix). */
export function outOfMemoryMessage(path: string): string {
  if (/\/tools\/video-splitter\//.test(path)) return OUT_OF_MEMORY_SPLITTER_MESSAGE;
  if (/\/tools\/audio-joiner\//.test(path)) return OUT_OF_MEMORY_JOINER_MESSAGE;
  if (/\/tools\/(audio-|normalize-audio|remove-background-noise|bpm-detector)/.test(path)) return OUT_OF_MEMORY_SOUND_MESSAGE;
  return OUT_OF_MEMORY_MESSAGE;
}

export function isOutOfMemory(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    (error.name === 'RangeError' && /array buffer allocation failed/i.test(error.message)) ||
    /createBuffer\([^)]*\) failed/i.test(error.message) ||
    /out of memory/i.test(error.message)
  );
}

/**
 * «QuotaExceededError» covers two different walls, both reached people raw in the 7 days to 14 Dec
 * 2026: the browser's storage for the result is full (video-splitter, 1920x1080, «exceed its storage
 * quota») and the device has no free hardware encoder (scene-detector, «ran out of platform encoders»).
 */
export const STORAGE_FULL_MESSAGE =
  'There is not enough free space on this device for the browser to hold the result. Free some disk space, or save fewer or shorter parts at a time.';
export const ENCODERS_BUSY_MESSAGE =
  "This device's video encoder is busy (another tab or app is using it). Close other video tabs and apps, then try again.";

export function explainQuota(error: unknown): string | null {
  if (!(error instanceof Error) || error.name !== 'QuotaExceededError') return null;
  return /encoder/i.test(error.message) ? ENCODERS_BUSY_MESSAGE : STORAGE_FULL_MESSAGE;
}

/**
 * What to try when this browser cannot decode a video. «Chrome or Edge usually can» was told to people
 * already in Chrome: fade-video, Chrome 158/159 on Windows, H.264 files of 4 minutes, 5 events in the
 * 5 days to 17 Dec 2026, and boomerang on Chrome 142 / Linux. A Chromium browser (Chrome, Edge, Opera,
 * Yandex: «Chrome/» in the user agent) gets what it can still change: the browser version, its hardware
 * acceleration, the file's codec. On an iPhone or iPad another browser changes nothing, all of them are
 * Safari inside, and WebCodecs came with iOS 16.4: two people in the 28 days to 26 Dec 2026 (Safari 15,
 * and an in-app browser that ran a 480x360 H.264 clip four times) were still sent to Chrome.
 */
export const decodeElsewhereHint = (userAgent: string): string => DECODE_HINTS[hintFor(userAgent)].en;

function hintFor(userAgent: string): keyof typeof DECODE_HINTS {
  if (/iPhone|iPad|iPod/.test(userAgent)) {
    const standalone = typeof navigator !== 'undefined' && 'standalone' in navigator && navigator.standalone;
    const embedded = !/Safari\//.test(userAgent) || /GSA\/|\bLine\/|LinkedInApp|Instagram|FBAN\/|FBAV\/|FBIOS|Facebook/i.test(userAgent);
    if (!standalone && embedded) {
      return 'embedded';
    }
    return 'ios';
  }
  return /Chrome\//.test(userAgent) ? 'chromium' : 'other';
}

/** The refusal of a video this browser has no decoder for, with what the person can still change; `file` names one of several. */
export function cannotDecodeVideoError(file?: { name: string }): Error {
  const hint = DECODE_HINTS[hintFor(typeof navigator === 'undefined' ? '' : navigator.userAgent)];
  const texts = Object.fromEntries(Object.entries(CANNOT_DECODE_VIDEO).map(([lang, text]) => [lang, `${file ? '{name}: ' : ''}${text} ${hint[lang as Lang]}`])) as Record<Lang, string>;
  return Object.assign(inPageLanguage(texts, file?.name), file && { fileNames: [file.name] });
}

export const CANNOT_DECODE_VIDEO: Record<Lang, string> = {
  en: 'This browser cannot decode that video.',
  ru: 'Этот браузер не может прочитать это видео.',
  es: 'Este navegador no puede decodificar ese vídeo.',
  pt: 'Este navegador não consegue decodificar esse vídeo.',
  id: 'Peramban ini tidak bisa membaca video itu.',
  tr: 'Bu tarayıcı bu videoyu çözemiyor.',
  ar: 'لا يستطيع هذا المتصفح فك ترميز هذا الفيديو.',
};
export const DECODE_HINTS: Record<'embedded' | 'ios' | 'chromium' | 'other', Record<Lang, string>> = {
  embedded: {
    en: 'This page is open inside another app. Open life2film.com in Safari itself and try again; if it still fails, update iOS (16.4 or newer).',
    ru: 'Страница открыта внутри другого приложения. Откройте life2film.com в самом Safari и попробуйте снова; если не поможет, обновите iOS (16.4 или новее).',
    es: 'Esta página está abierta dentro de otra app. Abre life2film.com en Safari e inténtalo de nuevo; si sigue fallando, actualiza iOS (16.4 o posterior).',
    pt: 'Esta página está aberta dentro de outro app. Abra life2film.com no próprio Safari e tente de novo; se ainda falhar, atualize o iOS (16.4 ou mais recente).',
    id: 'Halaman ini terbuka di dalam aplikasi lain. Buka life2film.com langsung di Safari dan coba lagi; jika masih gagal, perbarui iOS (16.4 atau lebih baru).',
    tr: 'Bu sayfa başka bir uygulamanın içinde açık. life2film.com adresini doğrudan Safari’de açıp yeniden deneyin; yine olmazsa iOS’u güncelleyin (16.4 veya üstü).',
    ar: 'هذه الصفحة مفتوحة داخل تطبيق آخر. افتح life2film.com في Safari نفسه وحاول مجددًا؛ وإن استمر الفشل فحدّث iOS (الإصدار 16.4 أو أحدث).',
  },
  ios: {
    en: 'Every browser on an iPhone or iPad is Safari inside, so another one will not help. Update iOS (16.4 or newer), or convert the file to MP4 (H.264) and choose it again.',
    ru: 'На iPhone и iPad любой браузер внутри — Safari, поэтому другой не поможет. Обновите iOS (16.4 или новее) или переведите файл в MP4 (H.264) и выберите его снова.',
    es: 'En un iPhone o iPad todos los navegadores son Safari por dentro, así que otro no servirá. Actualiza iOS (16.4 o posterior) o convierte el archivo a MP4 (H.264) y vuelve a elegirlo.',
    pt: 'No iPhone ou iPad todo navegador é o Safari por dentro, então outro não vai ajudar. Atualize o iOS (16.4 ou mais recente) ou converta o arquivo para MP4 (H.264) e escolha-o de novo.',
    id: 'Semua peramban di iPhone atau iPad pada dasarnya Safari, jadi peramban lain tidak membantu. Perbarui iOS (16.4 atau lebih baru), atau ubah berkas ke MP4 (H.264) lalu pilih lagi.',
    tr: 'iPhone ve iPad’deki her tarayıcı aslında Safari’dir, başka biri işe yaramaz. iOS’u güncelleyin (16.4 veya üstü) ya da dosyayı MP4’e (H.264) dönüştürüp yeniden seçin.',
    ar: 'كل متصفح على iPhone أو iPad هو Safari من الداخل، فلن يفيد متصفح آخر. حدّث iOS (الإصدار 16.4 أو أحدث)، أو حوّل الملف إلى MP4 ‏(H.264) واختره من جديد.',
  },
  chromium: {
    en: 'Update the browser and check that hardware acceleration is on in its settings, or convert the file to MP4 (H.264) and choose it again.',
    ru: 'Обновите браузер и проверьте, что в настройках включено аппаратное ускорение, или переведите файл в MP4 (H.264) и выберите его снова.',
    es: 'Actualiza el navegador y comprueba que la aceleración por hardware esté activada en los ajustes, o convierte el archivo a MP4 (H.264) y vuelve a elegirlo.',
    pt: 'Atualize o navegador e veja se a aceleração de hardware está ativada nas configurações, ou converta o arquivo para MP4 (H.264) e escolha-o de novo.',
    id: 'Perbarui peramban dan pastikan akselerasi perangkat keras aktif di setelannya, atau ubah berkas ke MP4 (H.264) lalu pilih lagi.',
    tr: 'Tarayıcıyı güncelleyin ve ayarlarda donanım hızlandırmanın açık olduğunu kontrol edin ya da dosyayı MP4’e (H.264) dönüştürüp yeniden seçin.',
    ar: 'حدّث المتصفح وتأكد من تفعيل تسريع الأجهزة في إعداداته، أو حوّل الملف إلى MP4 ‏(H.264) واختره من جديد.',
  },
  other: {
    en: 'Chrome or Edge usually can.',
    ru: 'Chrome или Edge обычно могут.',
    es: 'Chrome o Edge suelen poder.',
    pt: 'O Chrome ou o Edge geralmente conseguem.',
    id: 'Chrome atau Edge biasanya bisa.',
    tr: 'Chrome veya Edge genellikle çözebilir.',
    ar: 'عادةً يستطيع Chrome أو Edge ذلك.',
  },
};

/**
 * The decoder accepted the file and then stopped on a frame. Reached people raw as «EncodingError:
 * Decoder failure»: boomerang-video and blur-background-video, Safari 26-27 on iOS, 1440x1080 and
 * 2160x3840 clips, 6 events in the 14 days to 19 Dec 2026. Every iOS browser is Safari inside, so
 * the way out is the file, not another browser.
 */
export const DECODER_STOPPED_MESSAGE =
  "This browser's video decoder stopped partway through that file. Reload the page and try once more; if it stops again, convert the file to MP4 (H.264, 1080p or smaller) and choose it again.";

/**
 * The decoder handed back a frame with no picture in it, and drawing it threw «InvalidStateError».
 * Reached people raw as «Buffer has no frame» (fade-video, Safari 27 / iOS, 2160x3838, 21 Dec 2026)
 * and «drawImage: Passed-in video frame is "broken"» (video-splitter, Firefox, 8 Dec 2026). Same way
 * out as a decoder that stopped: reload once, then a smaller MP4.
 */
export function isBrokenFrame(error: unknown): boolean {
  return error instanceof Error && error.name === 'InvalidStateError' && /has no frame|frame is "?broken/i.test(error.message);
}

/** The video decoder gave up on a frame it had been given: `canvasesAt` tries again, then the player. */
export function isDecoderStop(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (error.name === 'EncodingError' && /decod/i.test(error.message)) || /^(decoder failure|decoding error)\.?$/i.test(error.message.trim()) || isBrokenFrame(error);
}

/**
 * The browser opened the video but its decoder failed when asked for a later frame (`seek` in
 * `frames.ts`): the file is damaged there or its codec trips this decoder midway. Reached people as
 * «seek to 6.52s failed» on scene-detector (Chrome 159 / Windows, 7 days to 21 Dec 2026).
 */
export const SEEK_FAILED_MESSAGE =
  'The browser could not read part of that video (the file may be damaged there, or its codec trips this browser). Convert it to MP4 (H.264) and choose it again.';

/**
 * The video encoder accepted the size and codec, then failed on the frames: a hardware encoder that
 * gave up. Reached people raw as «OperationError: Encoding error.» (add-border, fade, blur-background,
 * compressor; Chrome on Windows and Android, 5 people in the 30 days to 22 Dec 2026), «Encoder
 * initialization error» and «Encoder creation failed». `withSoftwareRetry` and `nextAttempt` first try
 * once more in software; this is what a person reads when that failed too.
 */
export const ENCODER_FAILED_MESSAGE =
  "This device's video encoder stopped while writing the result. Close other video tabs and apps and try again; if it stops again, use a smaller or shorter video.";

/**
 * The same for the sound encoder: `addStereo` marks its error. One that fails only in the last flush cannot
 * be told from the picture encoder: that render runs twice and then ends as it does today.
 */
export const SOUND_ENCODER_FAILED_MESSAGE =
  "This device's sound encoder stopped while writing the result. Close other video tabs and apps and try again; if it stops again, use a shorter video.";

/** The same, or the accelerator refused to start: what a canvas render meets, where `nextAttempt` is not asked. */
const isRenderFailure = (error: unknown): boolean =>
  isEncoderFailure(error) || (error instanceof Error && /^encoding error\. \(failed to initialize video encode accelerator/i.test(error.message));

const soundFailures = new WeakSet<object>();
export const markSoundFailure = (error: unknown): void => { if (error instanceof Error) soundFailures.add(error); };
const isSoundFailure = (error: unknown): boolean => error instanceof Error && soundFailures.has(error);

export function isEncoderFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  // «Encoding task did not complete» is Safari on iOS: boomerang and add-border, 3 people in the 7 days to 31 Dec 2026.
  // «Encoding error. (Failed to initialize video encode accelerator.)» has its own retry in `nextAttempt`.
  return /^encoding error\.?$|^encoding task did not complete\.?$|^encoder (initialization error|creation failed)\.?$/i.test(error.message.trim());
}

export type Acceleration = 'no-preference' | 'prefer-software';

/**
 * Progress of a render that may run twice: the software run fills what the first one left of the bar,
 * at least its last tenth, so the number keeps moving through the whole second run.
 */
export function progressOverRuns(show: (f: number) => void): (acceleration: Acceleration, f: number) => void {
  let reached = 0;
  return (acceleration, f) => {
    if (acceleration === 'no-preference') { reached = f; show(f); return; }
    const from = Math.min(reached, 0.9);
    show(from + (1 - from) * f);
  };
}

/** Run a canvas render; when the encoder fails, once more with the software one. The first error is the one kept. */
export async function withSoftwareRetry<T>(run: (acceleration: Acceleration) => Promise<T>): Promise<T> {
  try {
    return await run('no-preference');
  } catch (error) {
    if (!isRenderFailure(error) || isSoundFailure(error)) throw error;
    return run('prefer-software').catch((second) => { throw isSoundFailure(second) ? second : error; });
  }
}

/** A whole render with its progress, run once more in software when the device's video encoder fails. */
export function renderTwice<T>(onProgress: ((f: number) => void) | undefined, run: (acceleration: Acceleration, show: (f: number) => void) => Promise<T>): Promise<T> {
  const progress = progressOverRuns((f) => onProgress?.(f));
  return withSoftwareRetry((acceleration) => run(acceleration, (f) => progress(acceleration, f)));
}

export const CANNOT_DECODE_SOUND_MESSAGE =
  'This browser cannot decode the sound of that file. MP3, M4A, WAV, MP4 and MOV usually work.';

/**
 * What an audio tool throws when the sound did not decode. A lost file, a full memory and a page from
 * before a deploy keep their own error, because each has its own way out. Everything else reads as a file
 * the browser cannot decode, with the raw exception in `context` for `tool_failed`. `explainFailure` is not
 * asked: it answers any decoding EncodingError with a sentence about the video decoder.
 */
export function soundDecodeError(error: unknown): unknown {
  if (isFileLost(error) || isOutOfMemory(error) || isStaleChunkError(error)) return error;
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const source = lastSource();
  return Object.assign(new Error(CANNOT_DECODE_SOUND_MESSAGE), { context: `${source ? `src=${source} | ` : ''}${raw}` });
}

/**
 * Sound the person asked for that cannot go into the result: said before anything is saved, never saved
 * silent as a success. Until 30 Dec 2026 Safari before 26 (no AudioDecoder) got a mute film and «Saved»
 * from every tool that re-encodes sound, and so did a film with AC-3 sound in Chrome.
 */
export const SOUND_LOST: Record<Lang, string> = {
  en: '{name}: this browser cannot read the sound, so the video would come out silent. Nothing was saved. Convert the file to MP4 with AAC sound, or try an up-to-date Chrome on a computer. If you do not need the sound, remove it first: life2film.com/tools/remove-audio-from-video/',
  ru: '{name}: этот браузер не может прочитать звук, и видео вышло бы немым. Ничего не сохранено. Переведите файл в MP4 со звуком AAC или попробуйте свежий Chrome на компьютере. Если звук не нужен, сначала уберите его: life2film.com/ru/tools/remove-audio-from-video/',
  es: '{name}: este navegador no puede leer el sonido, así que el vídeo saldría mudo. No se ha guardado nada. Convierte el archivo a MP4 con sonido AAC o prueba con un Chrome actualizado en un ordenador. Si no necesitas el sonido, quítalo antes: life2film.com/es/tools/remove-audio-from-video/',
  pt: '{name}: este navegador não consegue ler o som, então o vídeo sairia mudo. Nada foi salvo. Converta o arquivo para MP4 com som AAC ou tente um Chrome atualizado no computador. Se não precisar do som, remova-o antes: life2film.com/pt/tools/remove-audio-from-video/',
  id: '{name}: peramban ini tidak bisa membaca suaranya, jadi videonya akan bisu. Tidak ada yang disimpan. Ubah berkas ke MP4 dengan suara AAC, atau coba Chrome terbaru di komputer. Jika suaranya tidak diperlukan, hapus dulu: life2film.com/id/tools/remove-audio-from-video/',
  tr: '{name}: bu tarayıcı sesi okuyamıyor, bu yüzden video sessiz çıkardı. Hiçbir şey kaydedilmedi. Dosyayı AAC sesli MP4’e dönüştürün veya bilgisayarda güncel bir Chrome deneyin. Ses gerekmiyorsa önce kaldırın: life2film.com/tr/tools/remove-audio-from-video/',
  ar: '{name}: لا يستطيع هذا المتصفح قراءة الصوت، فكان الفيديو سيخرج صامتًا. لم يُحفظ أي شيء. حوّل الملف إلى MP4 بصوت AAC، أو جرّب إصدارًا حديثًا من Chrome على الكمبيوتر. إن لم تكن بحاجة إلى الصوت فأزله أولًا: life2film.com/ar/tools/remove-audio-from-video/',
};
/** The same for the music chosen for a film. */
export const SONG_LOST: Record<Lang, string> = {
  en: '{name}: this browser cannot read that song, so the video would have no music. Nothing was saved. Choose an MP3, M4A or WAV file.',
  ru: '{name}: этот браузер не может прочитать песню, и видео осталось бы без музыки. Ничего не сохранено. Выберите файл MP3, M4A или WAV.',
  es: '{name}: este navegador no puede leer esa canción, así que el vídeo se quedaría sin música. No se ha guardado nada. Elige un archivo MP3, M4A o WAV.',
  pt: '{name}: este navegador não consegue ler essa música, então o vídeo ficaria sem música. Nada foi salvo. Escolha um arquivo MP3, M4A ou WAV.',
  id: '{name}: peramban ini tidak bisa membaca lagu itu, jadi videonya akan tanpa musik. Tidak ada yang disimpan. Pilih berkas MP3, M4A, atau WAV.',
  tr: '{name}: bu tarayıcı şarkıyı okuyamıyor, bu yüzden videoda müzik olmazdı. Hiçbir şey kaydedilmedi. MP3, M4A veya WAV dosyası seçin.',
  ar: '{name}: لا يستطيع هذا المتصفح قراءة هذه الأغنية، فكان الفيديو سيبقى بلا موسيقى. لم يُحفظ أي شيء. اختر ملف MP3 أو M4A أو WAV.',
};

/** No sound encoder: every browser has one or gets ours (`withAac` in encode.ts), so its download failed. */
export const NO_SOUND_ENCODER: Record<Lang, string> = {
  en: 'The sound encoder did not load, so the video would come out silent. Nothing was saved. Check the connection, reload the page and run it again.',
  ru: 'Кодировщик звука не загрузился, и видео вышло бы немым. Ничего не сохранено. Проверьте соединение, перезагрузите страницу и запустите ещё раз.',
  es: 'El codificador de sonido no se cargó, así que el vídeo saldría mudo. No se ha guardado nada. Revisa la conexión, recarga la página y vuelve a intentarlo.',
  pt: 'O codificador de som não carregou, então o vídeo sairia mudo. Nada foi salvo. Verifique a conexão, recarregue a página e tente de novo.',
  id: 'Pengode suara tidak termuat, jadi videonya akan bisu. Tidak ada yang disimpan. Periksa koneksi, muat ulang halaman, lalu jalankan lagi.',
  tr: 'Ses kodlayıcı yüklenmedi, bu yüzden video sessiz çıkardı. Hiçbir şey kaydedilmedi. Bağlantıyı kontrol edin, sayfayı yenileyin ve yeniden çalıştırın.',
  ar: 'لم يُحمَّل مُرمِّز الصوت، فكان الفيديو سيخرج صامتًا. لم يُحفظ أي شيء. تحقق من الاتصال وأعد تحميل الصفحة ثم شغّل الأداة من جديد.',
};

/** An error in the language of the page. `english` is what is counted: one failure must not be seven. */
function inPageLanguage(texts: Record<Lang, string>, name = ''): Error & { english: string } {
  const lang = (typeof document === 'undefined' ? 'en' : document.documentElement.lang) as Lang;
  const say = (text: string) => text.replace('{name}', () => name);
  return Object.assign(new Error(say(texts[lang] ?? texts.en)), { english: say(texts.en) });
}

export const noSoundEncoderError = (): Error => inPageLanguage(NO_SOUND_ENCODER);

/** Add Music was asked to start the song after its end: the film would have no music. */
export const SONG_STARTS_LATE: Record<Lang, string> = {
  en: '{name}: the song is shorter than the start you chose, so the video would have no music. Choose an earlier start.',
  ru: '{name}: песня короче выбранного начала, и видео осталось бы без музыки. Выберите начало раньше.',
  es: '{name}: la canción es más corta que el inicio elegido, así que el vídeo se quedaría sin música. Elige un inicio anterior.',
  pt: '{name}: a música é mais curta que o início escolhido, então o vídeo ficaria sem música. Escolha um início mais cedo.',
  id: '{name}: lagu ini lebih pendek dari titik mulai yang dipilih, jadi videonya akan tanpa musik. Pilih titik mulai yang lebih awal.',
  tr: '{name}: şarkı seçtiğiniz başlangıçtan kısa, bu yüzden videoda müzik olmazdı. Daha erken bir başlangıç seçin.',
  ar: '{name}: الأغنية أقصر من نقطة البداية التي اخترتها، فكان الفيديو سيبقى بلا موسيقى. اختر بداية أبكر.',
};

/**
 * The refusal for `file`, in the page's language. A lost file, a full memory and a page from before a
 * deploy keep their own error, as in `soundDecodeError`. `fileNames` keeps the name out of analytics.
 */
export function soundLostError(file: { name: string }, cause?: unknown, texts = SOUND_LOST): unknown {
  if (isFileLost(cause) || isOutOfMemory(cause) || isStaleChunkError(cause)) return cause;
  const raw = cause instanceof Error ? `${cause.name}: ${cause.message}` : 'no sound';
  const source = lastSource();
  return Object.assign(inPageLanguage(texts, file.name), { fileNames: [file.name], context: `${source ? `src=${source} | ` : ''}${raw}` });
}

export function explainFailure(error: unknown): string | null {
  if (error instanceof Error && error.name === 'SeekError') return SEEK_FAILED_MESSAGE;
  if (isFileLost(error)) return FILE_LOST_MESSAGE;
  if (isStaleChunkError(error)) return STALE_PAGE_MESSAGE;
  if (isDecoderStop(error)) return DECODER_STOPPED_MESSAGE;
  if (isRenderFailure(error)) return isSoundFailure(error) ? SOUND_ENCODER_FAILED_MESSAGE : ENCODER_FAILED_MESSAGE;
  const quota = explainQuota(error);
  if (quota) return quota;
  if (error instanceof Error && error.name === 'UnsupportedInputFormatError') return FORMAT_REFUSED_MESSAGE;
  if (isOutOfMemory(error)) return outOfMemoryMessage(typeof location === 'undefined' ? '' : location.pathname);
  return null;
}
