import type { Lang } from '../i18n';
import type { FaqEntry, Tool, ToolGroup } from './tools';

/**
 * Tool pages in other languages.
 *
 * Only the words change: the markup, the scripts and the engine are identical, so a translation is
 * data rather than another page. What is worth translating is what a search engine reads and what a
 * visitor sees before deciding to stay — the title, the promise, the feature list and the questions.
 *
 * A locale may translate some tools and not others. Anything missing falls back to English rather
 * than blocking the rest, and `hreflang` is emitted only for the locales that actually have the
 * page — claiming a translation that does not exist is what sent crawlers to 404s before.
 */
export interface ToolTranslation {
  /** How this tool is searched for in this language — the phrase belongs in the title. */
  searchPhrase: string;
  title: string;
  description: string;
  heading: string;
  accent: string;
  lede: string;
  blurb: string;
  featureList: string[];
  faq: FaqEntry[];
}

export type ToolTranslations = Partial<Record<string, ToolTranslation>>;

/** Strings shared by every tool's interface, so a page is not half-translated. */
export interface ToolChrome {
  allTools: string;
  chooseFile: string;
  chooseVideo: string;
  /** Shown in a tool whose scripts reached the browser from neither host (page/asset-rescue.js). */
  assetsDead: string;
  dragHint: string;
  download: string;
  otherTools: string;
  /** Heading of the related-tools cards under a tool. */
  similar: string;
  /** The link to the hub beside it; {n} is the number of tools. */
  allToolsN: string;
  /** The articles about a tool, under it (lib/articles.ts), and the link to all of them. */
  reading: string;
  allArticles: string;
  privacyNote: string;
  questions: string;
  buildIntoProject: string;
  copy: string;
  copied: string;
  promptTab: string;
  codeTab: string;
  /** The one line under every tool that points at the app. */
  appPitch: string;
  appCta: string;
  /** Shown once a result is saved: the moment the app's pitch is most true. */
  appAfter: string;
  /** The same offer on a Mac: Life2Film Studio, the desktop app, instead of the iPhone one. */
  studioPitch: string;
  studioCta: string;
  studioAfter: string;
  /** What Studio needs, under its button. */
  studioNote: string;
  /** After a save on Android, Windows or Linux, where no app exists yet: a waitlist form instead of
   * the App Store. `{platform}` is filled in the browser; the first sentence shows only after a save. */
  emailAfter: string;
  /** Under the form: what the address is for. */
  emailNote: string;
  emailCta: string;
  emailDone: string;
  emailFail: string;
  /** The phone offer on the BPM page: its visitors come with a track, not a camera roll
   * (the RU page is the site's most-searched, 5,937 impressions in 28 days to 19 Nov 2026). */
  appAfterBeat: string;
  /** After a slideshow: the app does the same from photos AND videos, choosing the moments itself. */
  appAfterPhotos: string;
  /** Per-tool line under a saved result, naming what the app would do with THIS result. Falls back to appAfter. */
  appAfterBy?: Record<string, string>;
  /** Beside the QR code on a computer: the app is for the phone in their pocket. */
  qrNote?: string;
  /** One line under the tool's lede: who makes the tool, and the app that does the whole edit. */
  appTop?: string;
}

export const CHROME: Record<Lang, ToolChrome> = {
  en: {
    appTop: 'Free tools from Life2Film, the iPhone app that edits your day into a film by itself.',
    allTools: '← All tools',
    chooseFile: 'Choose a file',
    chooseVideo: 'Choose a video file',
    assetsDead: 'This tool could not load: your network or a blocker stopped its files. Try another network, or turn the VPN or blocker off for life2film.com, and reload the page.',
    dragHint: 'or drag it here',
    download: 'Download',
    otherTools: 'The other tools',
    similar: 'Tools like this',
    allToolsN: 'All {n} tools →',
    reading: 'Further reading',
    allArticles: 'All articles →',
    privacyNote:
      'Your file is read and re-encoded by your own browser. No request carries it anywhere — this page has no upload endpoint to send it to.',
    questions: 'Questions',
    buildIntoProject: 'Build this into your own project',
    copy: 'Copy',
    copied: 'Copied',
    promptTab: 'Prompt for an agent',
    codeTab: 'Code',
    appPitch:
      'These tools do one step by hand. Life2Film, our iPhone app, cuts your whole camera roll into a film on its own, on the device.',
    appCta: 'Get Life2Film for iPhone',
    appAfter:
      'Saved. Life2Film does the whole edit by itself: it picks the best moments from your camera roll and cuts them to music, on iPhone.',
    studioPitch: "Life2Film Studio for Mac does the whole edit on your desktop: it finds the best moments in your footage and cuts them to music.",
    studioCta: "Download Life2Film Studio",
    studioAfter: "Saved. Life2Film Studio for Mac does the whole edit by itself: best moments, cut to music, on your desktop.",
    studioNote: "Apple Silicon · macOS 15+ · free in beta",
    emailAfter: "Saved. Life2Film, the app that edits a whole day of clips into a film by itself, is coming to {platform}. Leave your email and we'll send the link when it's out.",
    emailNote: "One email on launch day, nothing else. We'll ask you to confirm the address.",
    emailCta: "Notify me",
    emailDone: "Done. Check your inbox and confirm the address.",
    emailFail: "That didn't go through. Try again in a minute.",
    appAfterBeat: 'Saved. Life2Film cuts your iPhone videos to the beat of a track like this one by itself: pick the song, it picks the moments.',
    appAfterPhotos: 'Saved. Life2Film makes this from your iPhone\'s photos and videos together, by itself: you pick the song, it picks the moments and cuts on the beat.',
    appAfterBy: {
      'travel-map-video': 'Saved. A map says where; the film is in your camera roll. In Life2Film on iPhone, set the dates of the trip and choose Travel: it picks the moments and cuts them to music.',
      'video-splitter': 'Saved. Now make a film of those parts: Life2Film picks the best moments from them and cuts them to music, on your iPhone.',
      'video-to-frames': 'Saved. Life2Film finds the best frames in your camera roll by itself and turns the day into a film cut to music, on iPhone.',
      'scene-detector': 'Those are the cuts in your video. Life2Film keeps only the best scenes and edits them to a song, on your iPhone.',
      'video-trimmer': 'Saved. Trimming one clip is step one; Life2Film trims all of a day\'s clips and joins the best moments to music, on iPhone.',
      'video-compressor': 'Saved. Life2Film makes a short film out of a long day of clips, small enough to send, on your iPhone.',
      'crop-video': 'Saved. Life2Film makes vertical films for Reels and TikTok from your clips by itself, cut to music, on iPhone.',
      'auto-montage': 'Saved. The Life2Film app does this with your whole camera roll, in 4K, with titles and photos, on iPhone.',
      'video-editor': 'Saved. Next time skip the timeline: the Life2Film app edits your whole camera roll by itself, cut to music, on iPhone.',
      'remove-video-background': 'Saved. Life2Film turns your clips into a finished film cut to music, on your iPhone.',
      'add-christmas-music-to-video': 'Saved. Life2Film on iPhone cuts your clips to a track by itself, and from 1 to 24 December its Merry Christmas row turns the whole year into a greeting film.',
      'add-snow-to-video': 'Saved. Life2Film on iPhone automatically edits your winter photos and clips into one film set to music. Your footage stays on the phone.',
      'photo-dump-video-maker': 'Saved. This page used the photos you dropped. Life2Film on iPhone goes through the whole month by itself, picks the best moments and cuts them to music. Nothing leaves the phone.',
      'one-second-a-day-video-maker': 'Saved. Life2Film on iPhone looks through the camera roll by itself, picks the moments and cuts them to music: a day, a month or the whole year. The film of your year is free.',
      'year-recap-video-maker': 'Saved. This page used the photos you chose. Life2Film on iPhone goes through your whole library by itself, picks the best shots of every month and cuts them to music. The film of your year is free.',
      'travel-video-maker': 'Saved. In Life2Film on iPhone, set the dates of the trip and choose Travel: it picks the moments from your whole camera roll, keeps the days in order and cuts them to music.',
      'holiday-video-maker': 'Saved. Life2Film on iPhone cuts your whole year into a film by itself: from 1 to 24 December a Merry Christmas row sits under the year film, ready in one tap.',
    },
    qrNote: 'On your computer? Scan to open Life2Film on your iPhone.',
  },
  es: {
    appTop: 'Herramientas gratis de Life2Film, la app de iPhone que convierte tu día en una película por sí sola.',
    allTools: '← Todas las herramientas',
    chooseFile: 'Elige un archivo',
    chooseVideo: 'Elige un vídeo',
    assetsDead: 'Esta herramienta no se pudo cargar: tu red o un bloqueador ha detenido sus archivos. Prueba con otra red, o desactiva la VPN o el bloqueador para life2film.com, y recarga la página.',
    dragHint: 'o arrástralo aquí',
    download: 'Descargar',
    otherTools: 'Las demás herramientas',
    similar: 'Herramientas parecidas',
    allToolsN: 'Las {n} herramientas →',
    reading: 'Para leer más',
    allArticles: 'Todos los artículos →',
    privacyNote:
      'Tu navegador lee y recodifica el archivo. Ninguna petición lo envía a ninguna parte: esta página no tiene servidor al que subirlo.',
    questions: 'Preguntas',
    buildIntoProject: 'Añádelo a tu propio proyecto',
    copy: 'Copiar',
    copied: 'Copiado',
    promptTab: 'Instrucción para un agente',
    codeTab: 'Código',
    appPitch:
      'Estas herramientas hacen un paso a mano. Life2Film, nuestra app para iPhone, monta toda tu galería en una película por sí sola, en el propio dispositivo.',
    appCta: 'Descargar Life2Film para iPhone',
    appAfter:
      'Guardado. Life2Film hace todo el montaje solo: elige los mejores momentos de tu galería y los monta con música, en el iPhone.',
    studioPitch: "Life2Film Studio para Mac hace toda la edición en tu ordenador: encuentra los mejores momentos de tus vídeos y los monta con música.",
    studioCta: "Descargar Life2Film Studio",
    studioAfter: "Guardado. Life2Film Studio para Mac hace toda la edición solo: los mejores momentos, montados con música, en tu ordenador.",
    studioNote: "Apple Silicon · macOS 15+ · gratis en beta",
    emailAfter: "Guardado. Life2Film, la app que convierte todos los clips de un día en una película por sí sola, llegará pronto a {platform}. Deja tu email y te enviaremos el enlace cuando salga.",
    emailNote: "Un solo email el día del lanzamiento, nada más. Te pediremos confirmar la dirección.",
    emailCta: "Avísame",
    emailDone: "Listo. Revisa tu correo y confirma la dirección.",
    emailFail: "No se pudo enviar. Inténtalo de nuevo en un minuto.",
    appAfterBeat: 'Guardado. Life2Film monta solo los vídeos de tu iPhone al ritmo de una canción como esta: tú eliges la canción, él elige los momentos.',
    appAfterPhotos: 'Guardado. Life2Film hace esto solo con las fotos y los vídeos de tu iPhone juntos: tú eliges la canción, él elige los momentos y corta al ritmo.',
    appAfterBy: {
      'travel-map-video': 'Guardado. El mapa cuenta dónde; la película está en tu galería. En Life2Film para iPhone, pon las fechas del viaje: elige los momentos y los corta al ritmo de la música.',
      'year-recap-video-maker': 'Guardado. Esta página usó las fotos que elegiste. Life2Film en el iPhone recorre toda tu galería por sí sola, elige las mejores tomas de cada mes y las corta con la música. La película de tu año es gratis.',
      'holiday-video-maker': 'Guardado. Life2Film en el iPhone monta solo todo tu año en una película: del 1 al 24 de diciembre una fila de Feliz Navidad espera bajo la película del año, lista en un toque.',
    },
  },
  pt: {
    appTop: 'Ferramentas grátis do Life2Film, o app de iPhone que transforma seu dia em um filme sozinho.',
    allTools: '← Todas as ferramentas',
    chooseFile: 'Escolha um ficheiro',
    chooseVideo: 'Escolha um vídeo',
    assetsDead: 'Não foi possível carregar esta ferramenta: a sua rede ou um bloqueador impediu os ficheiros. Tente outra rede, ou desative a VPN ou o bloqueador para life2film.com, e recarregue a página.',
    dragHint: 'ou arraste-o para aqui',
    download: 'Descarregar',
    otherTools: 'As outras ferramentas',
    similar: 'Ferramentas parecidas',
    allToolsN: 'Todas as {n} ferramentas →',
    reading: 'Leia também',
    allArticles: 'Todos os artigos →',
    privacyNote:
      'O seu navegador lê e recodifica o ficheiro. Nenhum pedido o envia para lado nenhum — esta página não tem servidor para onde o enviar.',
    questions: 'Perguntas',
    buildIntoProject: 'Integre isto no seu projeto',
    copy: 'Copiar',
    copied: 'Copiado',
    promptTab: 'Instrução para um agente',
    codeTab: 'Código',
    appPitch:
      'Estas ferramentas fazem um passo à mão. A Life2Film, a nossa app para iPhone, monta a sua galeria inteira num filme sozinha, no próprio aparelho.',
    appCta: 'Obter a Life2Film para iPhone',
    appAfter:
      'Guardado. A Life2Film faz a montagem inteira sozinha: escolhe os melhores momentos da sua galeria e monta-os com música, no iPhone.',
    studioPitch: "O Life2Film Studio para Mac faz toda a edição no seu computador: encontra os melhores momentos dos seus vídeos e monta com música.",
    studioCta: "Baixar Life2Film Studio",
    studioAfter: "Salvo. O Life2Film Studio para Mac faz toda a edição sozinho: os melhores momentos, montados com música, no seu computador.",
    studioNote: "Apple Silicon · macOS 15+ · grátis no beta",
    emailAfter: "Salvo. O Life2Film, o app que transforma todos os clipes de um dia em um filme sozinho, chega em breve ao {platform}. Deixe seu e-mail e enviamos o link quando sair.",
    emailNote: "Um único e-mail no lançamento, nada mais. Vamos pedir para você confirmar o endereço.",
    emailCta: "Me avise",
    emailDone: "Pronto. Veja seu e-mail e confirme o endereço.",
    emailFail: "Não foi possível enviar. Tente de novo em um minuto.",
    appAfterBeat: 'Salvo. O Life2Film monta sozinho os vídeos do seu iPhone no ritmo de uma música como esta: você escolhe a música, ele escolhe os momentos.',
    appAfterPhotos: 'Salvo. O Life2Film faz isso sozinho com as fotos e os vídeos do seu iPhone juntos: você escolhe a música, ele escolhe os momentos e corta no ritmo.',
    appAfterBy: {
      'travel-map-video': 'Salvo. O mapa conta onde; o filme está na sua galeria. No Life2Film para iPhone, marque as datas da viagem: ele escolhe os momentos e corta no ritmo da música.',
      'one-second-a-day-video-maker': 'Salvo. O Life2Film no iPhone percorre a galeria sozinho, escolhe os momentos e corta no ritmo da música: um dia, um mês ou o ano inteiro. O filme do seu ano é grátis.',
      'year-recap-video-maker': 'Salvo. Esta página usou as fotos que você escolheu. O Life2Film no iPhone percorre a galeria inteira sozinho, escolhe as melhores cenas de cada mês e corta no ritmo da música. O filme do seu ano é grátis.',
      'holiday-video-maker': 'Salvo. O Life2Film no iPhone monta sozinho o seu ano inteiro num filme: de 1 a 24 de dezembro uma linha de Feliz Natal espera sob o filme do ano, pronta num toque.',
    },
  },
  id: {
    appTop: 'Alat gratis dari Life2Film, aplikasi iPhone yang mengubah harimu menjadi film dengan sendirinya.',
    allTools: '← Semua alat',
    chooseFile: 'Pilih berkas',
    chooseVideo: 'Pilih berkas video',
    assetsDead: 'Alat ini tidak bisa dimuat: jaringan Anda atau pemblokir menghentikan berkasnya. Coba jaringan lain, atau matikan VPN atau pemblokir untuk life2film.com, lalu muat ulang halaman.',
    dragHint: 'atau seret ke sini',
    download: 'Unduh',
    otherTools: 'Alat lainnya',
    similar: 'Alat serupa',
    allToolsN: 'Semua {n} alat →',
    reading: 'Bacaan lanjutan',
    allArticles: 'Semua artikel →',
    privacyNote:
      'Peramban Anda yang membaca dan mengodekan ulang berkas. Tidak ada permintaan yang mengirimnya ke mana pun — halaman ini tidak punya server tujuan unggah.',
    questions: 'Pertanyaan',
    buildIntoProject: 'Pasang ini di proyek Anda sendiri',
    copy: 'Salin',
    copied: 'Tersalin',
    promptTab: 'Perintah untuk agen',
    codeTab: 'Kode',
    appPitch:
      'Alat ini mengerjakan satu langkah secara manual. Life2Film, aplikasi iPhone kami, menyunting seluruh galeri Anda menjadi film secara otomatis, langsung di perangkat.',
    appCta: 'Unduh Life2Film untuk iPhone',
    appAfter:
      'Tersimpan. Life2Film mengerjakan seluruh suntingan sendiri: memilih momen terbaik dari galeri Anda dan menyusunnya dengan musik, di iPhone.',
    studioPitch: "Life2Film Studio untuk Mac mengerjakan seluruh editan di komputer Anda: menemukan momen terbaik dari video dan memotongnya sesuai musik.",
    studioCta: "Unduh Life2Film Studio",
    studioAfter: "Tersimpan. Life2Film Studio untuk Mac mengerjakan seluruh editan sendiri: momen terbaik, dipotong sesuai musik, di komputer Anda.",
    studioNote: "Apple Silicon · macOS 15+ · gratis selama beta",
    emailAfter: "Tersimpan. Life2Film, aplikasi yang menyunting semua klip sehari menjadi film dengan sendirinya, segera hadir untuk {platform}. Tinggalkan email Anda, kami kirim tautannya saat rilis.",
    emailNote: "Satu email saat rilis, tidak ada yang lain. Kami akan meminta Anda mengonfirmasi alamatnya.",
    emailCta: "Kabari saya",
    emailDone: "Selesai. Cek kotak masuk dan konfirmasi alamatnya.",
    emailFail: "Gagal terkirim. Coba lagi sebentar lagi.",
    appAfterBeat: 'Tersimpan. Life2Film memotong video iPhone Anda sendiri mengikuti ketukan lagu seperti ini: Anda pilih lagunya, ia pilih momennya.',
    appAfterPhotos: 'Tersimpan. Life2Film membuat ini sendiri dari foto dan video iPhone Anda sekaligus: Anda pilih lagunya, ia pilih momen dan memotong mengikuti ketukan.',
    appAfterBy: {
      'travel-map-video': 'Tersimpan. Peta menunjukkan tempatnya, filmnya ada di galerimu. Di Life2Film untuk iPhone, pilih tanggal perjalanan: aplikasi memilih momen dan memotongnya mengikuti musik.',
    },
  },
  ar: {
    appTop: 'أدوات مجانية من Life2Film، تطبيق iPhone الذي يحوّل يومك إلى فيلم بنفسه.',
    allTools: '← كل الأدوات',
    chooseFile: 'اختر ملفًا',
    chooseVideo: 'اختر ملف فيديو',
    assetsDead: 'تعذّر تحميل هذه الأداة: شبكتك أو أداة حظر أوقفت ملفاتها. جرّب شبكة أخرى، أو أوقف VPN أو أداة الحظر لموقع life2film.com، ثم أعد تحميل الصفحة.',
    dragHint: 'أو اسحبه إلى هنا',
    download: 'تنزيل',
    otherTools: 'الأدوات الأخرى',
    similar: 'أدوات مشابهة',
    allToolsN: 'كل الأدوات ({n}) ←',
    reading: 'للقراءة',
    allArticles: 'كل المقالات ←',
    privacyNote:
      'متصفحك هو الذي يقرأ الملف ويعيد ترميزه. لا يُرسَل في أي طلب إلى أي مكان — فهذه الصفحة لا تملك خادمًا يُرفع إليه.',
    questions: 'أسئلة',
    buildIntoProject: 'أضف هذا إلى مشروعك',
    copy: 'نسخ',
    copied: 'تم النسخ',
    promptTab: 'تعليمات لوكيل برمجي',
    codeTab: 'الشيفرة',
    appPitch:
      'هذه الأدوات تنجز خطوة واحدة يدويًا. أما Life2Film، تطبيقنا للآيفون، فيحوّل مكتبة صورك كلها إلى فيلم تلقائيًا، على الجهاز نفسه.',
    appCta: 'حمّل Life2Film للآيفون',
    appAfter:
      'تم الحفظ. يتولى Life2Film المونتاج كله بنفسه: يختار أفضل اللحظات من مكتبتك ويركّبها على الموسيقى، على الآيفون.',
    studioPitch: "يتولى Life2Film Studio لأجهزة Mac المونتاج كاملًا على حاسوبك: يجد أفضل اللحظات في مقاطعك ويقطّعها على إيقاع الموسيقى.",
    studioCta: "تنزيل Life2Film Studio",
    studioAfter: "تم الحفظ. يتولى Life2Film Studio لأجهزة Mac المونتاج كاملًا بنفسه: أفضل اللحظات، مقطّعة على الموسيقى، على حاسوبك.",
    studioNote: "Apple Silicon · macOS 15 أو أحدث · مجاني خلال النسخة التجريبية",
    emailAfter: "تم الحفظ. Life2Film، التطبيق الذي يحوّل كل مقاطع يومك إلى فيلم بنفسه، سيصل قريبًا إلى {platform}. اترك بريدك الإلكتروني وسنرسل لك الرابط عند صدوره.",
    emailNote: "رسالة واحدة يوم الإطلاق، لا شيء غيرها. سنطلب منك تأكيد العنوان.",
    emailCta: "أبلغني",
    emailDone: "تم. افحص بريدك وأكّد العنوان.",
    emailFail: "تعذّر الإرسال. حاول مجددًا بعد دقيقة.",
    appAfterBeat: 'تم الحفظ. يقطّع Life2Film مقاطع الآيفون بنفسه على إيقاع أغنية مثل هذه: أنت تختار الأغنية، وهو يختار اللحظات.',
    appAfterPhotos: 'تم الحفظ. يصنع Life2Film هذا بنفسه من صور الآيفون ومقاطعه معًا: أنت تختار الأغنية، وهو يختار اللحظات ويقطع على الإيقاع.',
  },
  ru: {
    appTop: 'Бесплатные инструменты от Life2Film — приложения для iPhone, которое само монтирует ваш день в фильм.',
    allTools: '← Все инструменты',
    chooseFile: 'Выберите файл',
    chooseVideo: 'Выберите видеофайл',
    assetsDead: 'Инструмент не загрузился: сеть или блокировщик не пропустили его файлы. Попробуйте другую сеть или отключите VPN или блокировщик для life2film.com и обновите страницу.',
    dragHint: 'или перетащите сюда',
    download: 'Скачать',
    otherTools: 'Другие инструменты',
    similar: 'Похожие инструменты',
    allToolsN: 'Все инструменты ({n}) →',
    reading: 'Почитать',
    allArticles: 'Все статьи →',
    privacyNote:
      'Файл читает и перекодирует ваш собственный браузер. Ни один запрос никуда его не отправляет — у этой страницы просто нет сервера, куда его загружать.',
    questions: 'Вопросы',
    buildIntoProject: 'Встроить в свой проект',
    copy: 'Копировать',
    copied: 'Скопировано',
    promptTab: 'Промпт для агента',
    codeTab: 'Код',
    appPitch:
      'Эти инструменты делают один шаг вручную. Life2Film, наше приложение для iPhone, само монтирует фильм из всей галереи, прямо на телефоне.',
    appCta: 'Скачать Life2Film для iPhone',
    appAfter:
      'Сохранено. Life2Film делает весь монтаж сам: выбирает лучшие моменты из галереи и складывает их под музыку, прямо на iPhone.',
    studioPitch: "Life2Film Studio для Mac делает весь монтаж на компьютере: находит лучшие моменты в ваших видео и режет их под музыку.",
    studioCta: "Скачать Life2Film Studio",
    studioAfter: "Сохранено. Life2Film Studio для Mac делает весь монтаж сам: лучшие моменты, нарезанные под музыку, прямо на компьютере.",
    studioNote: "Apple Silicon · macOS 15+ · бесплатно на время беты",
    emailAfter: "Сохранено. Life2Film, приложение, которое само монтирует фильм из всех роликов за день, скоро выйдет для {platform}. Оставьте email, пришлём ссылку, когда выйдет.",
    emailNote: "Одно письмо в день выхода, больше ничего. Попросим подтвердить адрес.",
    emailCta: "Сообщить мне",
    emailDone: "Готово. Проверьте почту и подтвердите адрес.",
    emailFail: "Не получилось отправить. Попробуйте через минуту.",
    appAfterBeat: 'Сохранено. Life2Film сам режет видео с iPhone в бит такого трека: вы выбираете песню, он выбирает моменты.',
    appAfterPhotos: 'Сохранено. Life2Film делает такое сам — из фото и видео с iPhone вместе: вы выбираете песню, он выбирает моменты и режет в бит.',
    appAfterBy: {
      'travel-map-video': 'Сохранено. Карта показывает где, а сам фильм лежит в вашей галерее. В Life2Film на iPhone выберите даты поездки: приложение само найдёт моменты и смонтирует их под музыку.',
      'video-splitter': 'Сохранено. Теперь сделайте из этих частей фильм: Life2Film выберет лучшие моменты и смонтирует их под музыку на iPhone.',
      'video-to-frames': 'Сохранено. Life2Film сам находит лучшие кадры в галерее и монтирует из дня фильм под музыку на iPhone.',
      'scene-detector': 'Это склейки вашего видео. Life2Film оставит только лучшие сцены и смонтирует их под песню на iPhone.',
      'video-trimmer': 'Сохранено. Обрезать один клип — первый шаг; Life2Film обрежет все клипы дня и склеит лучшее под музыку на iPhone.',
      'video-compressor': 'Сохранено. Life2Film делает из длинного дня короткий фильм, который легко отправить, прямо на iPhone.',
      'crop-video': 'Сохранено. Life2Film сам делает вертикальные ролики для Reels и TikTok из ваших клипов, под музыку, на iPhone.',
      'auto-montage': 'Сохранено. Приложение Life2Film делает такой монтаж из всей галереи, в 4K, с титрами и фото, на iPhone.',
      'video-editor': 'Сохранено. В следующий раз без таймлайна: приложение Life2Film само монтирует всю галерею под музыку, на iPhone.',
      'remove-video-background': 'Сохранено. Life2Film превращает ваши клипы в готовый фильм под музыку на iPhone.',
      'add-christmas-music-to-video': 'Сохранено. Life2Film на iPhone сам режет ролики под музыку, а в декабре под фильмом года ждёт «С Новым годом»: весь год семьи в одном ролике.',
      'add-snow-to-video': 'Сохранено. Life2Film на iPhone сам собирает из зимних фото и роликов фильм под музыку. Кадры остаются на телефоне.',
      'one-second-a-day-video-maker': 'Сохранено. Life2Film на iPhone сам просматривает галерею, выбирает моменты и монтирует их под музыку: день, месяц или весь год. Фильм года бесплатный.',
      'year-recap-video-maker': 'Сохранено. Здесь в фильм вошли фото, которые вы выбрали. Life2Film на iPhone сам просматривает всю галерею, берёт лучшие кадры каждого месяца и монтирует их под музыку. Фильм года бесплатный.',
      'holiday-video-maker': 'Сохранено. Life2Film на iPhone сам собирает фильм из всего года: в декабре под фильмом года стоит «С Новым годом», семейная нарезка года под музыку в одно касание.',
    },
    qrNote: 'Вы за компьютером? Наведите камеру телефона — Life2Film откроется на iPhone.',
  },
  tr: {
    appTop: "Life2Film'in ücretsiz araçları: gününüzü kendi başına filme dönüştüren iPhone uygulaması.",
    allTools: '← Tüm araçlar',
    chooseFile: 'Bir dosya seçin',
    chooseVideo: 'Bir video dosyası seçin',
    assetsDead: "Bu araç yüklenemedi: ağınız veya bir engelleyici dosyalarını durdurdu. Başka bir ağ deneyin ya da life2film.com için VPN'i veya engelleyiciyi kapatıp sayfayı yenileyin.",
    dragHint: 'ya da buraya sürükleyin',
    download: 'İndir',
    otherTools: 'Diğer araçlar',
    similar: 'Benzer araçlar',
    allToolsN: 'Tüm araçlar ({n}) →',
    reading: 'Okumaya devam',
    allArticles: 'Tüm yazılar →',
    privacyNote:
      'Dosyayı sizin tarayıcınız okur ve yeniden kodlar. Hiçbir istek onu bir yere göndermez — bu sayfanın yükleme yapacağı bir sunucu yok.',
    questions: 'Sorular',
    buildIntoProject: 'Kendi projenize ekleyin',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    promptTab: 'Bir ajan için komut',
    codeTab: 'Kod',
    appPitch:
      'Bu araçlar tek bir adımı elle yapar. iPhone uygulamamız Life2Film ise tüm galerinizi cihazın üzerinde, kendi kendine bir filme dönüştürür.',
    appCta: "iPhone için Life2Film'i indir",
    appAfter:
      "Kaydedildi. Life2Film tüm kurguyu kendisi yapar: galerinizden en iyi anları seçer ve müzikle birleştirir, iPhone'da.",
    studioPitch: "Mac için Life2Film Studio tüm kurguyu bilgisayarınızda yapar: videolarınızdaki en iyi anları bulur ve müziğe göre keser.",
    studioCta: "Life2Film Studio'yu indir",
    studioAfter: "Kaydedildi. Mac için Life2Film Studio tüm kurguyu kendisi yapar: en iyi anlar, müziğe göre kesilmiş, bilgisayarınızda.",
    studioNote: "Apple Silicon · macOS 15+ · beta süresince ücretsiz",
    emailAfter: "Kaydedildi. Bir günün tüm kliplerinden kendi kendine film çıkaran Life2Film yakında {platform} için geliyor. E-postanızı bırakın, çıktığında bağlantıyı gönderelim.",
    emailNote: "Çıkış gününde tek bir e-posta, başka bir şey yok. Adresi onaylamanızı isteyeceğiz.",
    emailCta: "Bana haber ver",
    emailDone: "Tamam. Gelen kutunuza bakıp adresi onaylayın.",
    emailFail: "Gönderilemedi. Bir dakika sonra tekrar deneyin.",
    appAfterBeat: 'Kaydedildi. Life2Film iPhone videolarınızı böyle bir şarkının ritmine göre kendisi keser: şarkıyı siz seçersiniz, anları o seçer.',
    appAfterPhotos: 'Kaydedildi. Life2Film bunu iPhone’unuzdaki fotoğraf ve videolardan birlikte kendisi yapar: şarkıyı siz seçersiniz, anları o seçer ve ritme göre keser.',
    appAfterBy: {
      'travel-map-video': 'Kaydedildi. Harita nereye gittiğini anlatır, film ise galerinde. iPhone’daki Life2Film’de gezinin tarihlerini seç: anları kendisi bulur ve müziğe göre keser.',
      'holiday-video-maker': 'Kaydedildi. iPhone’daki Life2Film bütün yılınızı kendiliğinden tek bir filme dönüştürür: aralıkta yıl filminin altında bir «Mutlu Yıllar» satırı tek dokunuşla hazır bekler.',
    },
  },
};

/** The English original, in the shape a translation has. */
export const asTranslation = (tool: Tool): ToolTranslation => ({
  searchPhrase: tool.searchPhrase,
  title: tool.title,
  description: tool.description,
  heading: tool.heading,
  accent: tool.accent,
  lede: tool.lede,
  blurb: tool.blurb,
  featureList: tool.featureList,
  faq: tool.faq,
});

/** The hub page, in each language. */
export interface HubWords {
  title: string;
  description: string;
  heading: string;
  lede: string;
  open: string;
  groups: Record<ToolGroup, { name: string; note: string }>;
  whyTitle: string;
  whyBody: string;
  engineTitle: string;
  engineBody: string;
  licenceNote: string;
  markdownNote: string;
}

export const HUB: Record<Lang, HubWords> = {
  en: {
    title: 'Free video tools that run in your browser — no upload, no watermark',
    description:
      'Trim, compress, convert and split video without uploading it. Everything runs in your browser through WebCodecs — no size limit, no watermark, no sign-up.',
    heading: 'Tools',
    lede: 'Video tools that run on your own machine, in a browser tab. Nothing uploads — which is also why they are free, have no size limit and add no watermark.',
    open: 'Open →',
    groups: {
      everyday: { name: 'Everyday', note: 'The things footage usually needs before anything else.' },
      create: { name: 'Make and style', note: 'Text, subtitles, a logo, a look, a new shape, or a video from scratch.' },
      audio: { name: 'Sound and music', note: 'For the track under the picture, or a song on its own.' },
      engine: {
        name: 'Made with the engine',
        note: 'These read what is in the video, which is the part other tools skip.',
      },
    },
    whyTitle: 'Why these exist',
    whyBody:
      '<p><a href="/">Life2Film</a> analyses footage and assembles it into a montage. That engine is a set of separable parts — one finds the beat in music, another finds the cuts in a video, another decides which moments are worth keeping.</p><p>Each part is useful on its own, and each is small enough to run in a browser tab. So rather than describe what the engine does, these pages let you run it.</p><p>The whole thing works without a server. Your file is read into memory, analysed by WebAssembly compiled from the same Rust the app uses, and forgotten when you close the tab.</p>',
    engineTitle: 'Use the engine yourself',
    engineBody:
      'The analysis behind the last three tools is published as a package. It finds the beat in music, the cuts in a video, and scores frames for picture quality — in a browser tab or in Node, with no server and no API key.',
    licenceNote:
      'Free for personal projects, study, research, charities and public institutions (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). Commercial use needs a licence — write to <a href="mailto:info@life2film.com">info@life2film.com</a> and you will probably get one.',
    markdownNote:
      'Every page here is also available as markdown: append <code>.md</code> to its address, or request it with <code>Accept: text/markdown</code>. The <a href="/llms.txt">site overview for agents</a> lists everything in one file.',
  },
  es: {
    title: 'Herramientas de vídeo gratis en tu navegador — sin subir nada',
    description:
      'Corta, comprime, convierte y divide vídeo sin subirlo. Todo funciona en tu navegador con WebCodecs: sin límite de tamaño, sin marca de agua y sin registro.',
    heading: 'Herramientas',
    lede: 'Herramientas de vídeo que se ejecutan en tu propio equipo, en una pestaña. No se sube nada — por eso son gratis, no tienen límite de tamaño y no ponen marca de agua.',
    open: 'Abrir →',
    groups: {
      everyday: { name: 'Cada día', note: 'Lo que el material suele necesitar antes que nada.' },
      create: { name: 'Crear y dar estilo', note: 'Texto, subtítulos, un logo, un look, otro formato o un video desde cero.' },
      audio: { name: 'Sonido y música', note: 'Para la pista bajo la imagen o una canción por sí sola.' },
      engine: {
        name: 'Hechas con el motor',
        note: 'Estas leen lo que hay dentro del vídeo, que es la parte que otras herramientas se saltan.',
      },
    },
    whyTitle: 'Por qué existen',
    whyBody:
      '<p><a href="/es/">Life2Film</a> analiza el material y lo monta. Ese motor son piezas separables: una encuentra el pulso de la música, otra los cortes de un vídeo, otra decide qué momentos merecen quedarse.</p><p>Cada pieza es útil por sí sola y cabe en una pestaña del navegador. Así que, en lugar de describir lo que hace el motor, estas páginas te dejan usarlo.</p><p>Todo funciona sin servidor. Tu archivo se lee en memoria, lo analiza WebAssembly compilado del mismo Rust que usa la app, y se olvida al cerrar la pestaña.</p>',
    engineTitle: 'Usa el motor tú mismo',
    engineBody:
      'El análisis que hay detrás de las últimas tres herramientas se publica como paquete. Encuentra el pulso de la música, los cortes de un vídeo y puntúa la calidad de imagen — en el navegador o en Node, sin servidor y sin clave de API.',
    licenceNote:
      'Gratis para proyectos personales, estudio, investigación, entidades benéficas e instituciones públicas (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). El uso comercial necesita licencia — escribe a <a href="mailto:info@life2film.com">info@life2film.com</a> y es muy probable que la obtengas.',
    markdownNote:
      'Todas estas páginas están también en markdown: añade <code>.md</code> a la dirección, o pídelo con <code>Accept: text/markdown</code>. El <a href="/llms.txt">resumen del sitio para agentes</a> lo lista todo en un archivo.',
  },
  pt: {
    title: 'Ferramentas de vídeo grátis no navegador — sem enviar nada',
    description:
      'Corte, comprima, converta e divida vídeo sem o enviar. Tudo corre no seu navegador com WebCodecs: sem limite de tamanho, sem marca de água e sem registo.',
    heading: 'Ferramentas',
    lede: 'Ferramentas de vídeo que correm na sua própria máquina, num separador. Nada é enviado — é também por isso que são gratuitas, não têm limite de tamanho e não põem marca de água.',
    open: 'Abrir →',
    groups: {
      everyday: { name: 'Do dia a dia', note: 'O que o material costuma precisar antes de tudo o resto.' },
      create: { name: 'Criar e estilizar', note: 'Texto, legendas, um logo, um visual, outro formato ou um vídeo do zero.' },
      audio: { name: 'Som e música', note: 'Para a faixa sob a imagem ou uma música sozinha.' },
      engine: {
        name: 'Feitas com o motor',
        note: 'Estas leem o que está dentro do vídeo, que é a parte que as outras ferramentas saltam.',
      },
    },
    whyTitle: 'Porque existem',
    whyBody:
      '<p>O <a href="/pt/">Life2Film</a> analisa o material e monta-o. Esse motor é um conjunto de peças separáveis: uma encontra a batida da música, outra os cortes de um vídeo, outra decide que momentos vale a pena guardar.</p><p>Cada peça é útil por si só e cabe num separador do navegador. Por isso, em vez de descrever o que o motor faz, estas páginas deixam-no usá-lo.</p><p>Tudo funciona sem servidor. O seu ficheiro é lido para memória, analisado por WebAssembly compilado do mesmo Rust que a app usa, e esquecido quando fecha o separador.</p>',
    engineTitle: 'Use o motor você mesmo',
    engineBody:
      'A análise por trás das últimas três ferramentas está publicada como pacote. Encontra a batida na música, os cortes num vídeo e pontua a qualidade de imagem — no navegador ou em Node, sem servidor e sem chave de API.',
    licenceNote:
      'Grátis para projetos pessoais, estudo, investigação, instituições de solidariedade e organismos públicos (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). O uso comercial precisa de licença — escreva para <a href="mailto:info@life2film.com">info@life2film.com</a> e é muito provável que a receba.',
    markdownNote:
      'Todas estas páginas existem também em markdown: acrescente <code>.md</code> ao endereço, ou peça-o com <code>Accept: text/markdown</code>. O <a href="/llms.txt">resumo do site para agentes</a> lista tudo num só ficheiro.',
  },
  id: {
    title: 'Alat video gratis di peramban — tanpa unggah, tanpa watermark',
    description:
      'Potong, kompres, konversi, dan bagi video tanpa mengunggahnya. Semua berjalan di peramban Anda lewat WebCodecs: tanpa batas ukuran, tanpa watermark, tanpa pendaftaran.',
    heading: 'Alat',
    lede: 'Alat video yang berjalan di mesin Anda sendiri, di dalam satu tab. Tidak ada yang diunggah — itu pula sebabnya semuanya gratis, tanpa batas ukuran, dan tanpa watermark.',
    open: 'Buka →',
    groups: {
      everyday: { name: 'Sehari-hari', note: 'Hal yang biasanya dibutuhkan rekaman sebelum apa pun.' },
      create: { name: 'Buat dan gaya', note: 'Teks, subtitle, logo, tampilan, bentuk baru, atau video dari nol.' },
      audio: { name: 'Suara dan musik', note: 'Untuk trek di bawah gambar, atau lagu itu sendiri.' },
      engine: {
        name: 'Dibuat dengan mesin analisis',
        note: 'Yang ini membaca isi videonya — bagian yang dilewati alat lain.',
      },
    },
    whyTitle: 'Mengapa ini ada',
    whyBody:
      '<p><a href="/id/">Life2Film</a> menganalisis rekaman dan menyusunnya menjadi montase. Mesin itu terdiri dari bagian-bagian yang bisa dipisah: satu mencari ketukan musik, satu mencari potongan dalam video, satu lagi menentukan momen mana yang layak disimpan.</p><p>Setiap bagian berguna sendiri, dan cukup ringan untuk berjalan di satu tab peramban. Jadi alih-alih menjelaskan apa yang mesin itu lakukan, halaman-halaman ini membiarkan Anda menjalankannya.</p><p>Semuanya bekerja tanpa server. Berkas Anda dibaca ke memori, dianalisis oleh WebAssembly hasil kompilasi Rust yang sama dengan aplikasinya, lalu dilupakan saat tab ditutup.</p>',
    engineTitle: 'Gunakan mesinnya sendiri',
    engineBody:
      'Analisis di balik tiga alat terakhir diterbitkan sebagai paket. Ia menemukan ketukan musik, potongan dalam video, dan menilai kualitas gambar — di peramban atau di Node, tanpa server dan tanpa kunci API.',
    licenceNote:
      'Gratis untuk proyek pribadi, studi, penelitian, lembaga amal, dan institusi publik (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). Penggunaan komersial perlu lisensi — tulis ke <a href="mailto:info@life2film.com">info@life2film.com</a> dan besar kemungkinan Anda mendapatkannya.',
    markdownNote:
      'Setiap halaman di sini juga tersedia sebagai markdown: tambahkan <code>.md</code> pada alamatnya, atau minta dengan <code>Accept: text/markdown</code>. <a href="/llms.txt">Ringkasan situs untuk agen</a> memuat semuanya dalam satu berkas.',
  },
  ar: {
    title: 'أدوات فيديو مجانية داخل المتصفح — بلا رفع وبلا علامة مائية',
    description:
      'قصّ الفيديو واضغطه وحوّله وقسّمه دون رفعه. كل شيء يعمل في متصفحك عبر WebCodecs: بلا حدّ للحجم، وبلا علامة مائية، وبلا تسجيل.',
    heading: 'الأدوات',
    lede: 'أدوات فيديو تعمل على جهازك أنت، داخل تبويب واحد. لا يُرفع أي شيء — ولهذا أيضًا هي مجانية، وبلا حدّ للحجم، وبلا علامة مائية.',
    open: 'افتح →',
    groups: {
      everyday: { name: 'كل يوم', note: 'ما تحتاجه اللقطات عادةً قبل أي شيء آخر.' },
      create: { name: 'الإنشاء والتنسيق', note: 'نص وترجمة وشعار ومظهر وشكل جديد، أو فيديو من الصفر.' },
      audio: { name: 'الصوت والموسيقى', note: 'للمسار تحت الصورة، أو لأغنية وحدها.' },
      engine: {
        name: 'مبنية على المحرّك',
        note: 'هذه تقرأ ما داخل الفيديو، وهو الجزء الذي تتجاوزه الأدوات الأخرى.',
      },
    },
    whyTitle: 'لماذا وُجدت',
    whyBody:
      '<p><a href="/ar/">Life2Film</a> يحلّل اللقطات ويجمعها في مونتاج. وهذا المحرّك مكوّن من أجزاء منفصلة: جزء يجد إيقاع الموسيقى، وآخر يجد القطعات في الفيديو، وثالث يقرّر أي اللحظات تستحق البقاء.</p><p>كل جزء مفيد بذاته، وصغير بما يكفي ليعمل في تبويب متصفح. لذا بدل وصف ما يفعله المحرّك، تتيح لك هذه الصفحات تشغيله.</p><p>كل ذلك يعمل بلا خادم. يُقرأ ملفك إلى الذاكرة، ويحلّله WebAssembly مُترجَم من نفس شيفرة Rust التي يستخدمها التطبيق، ثم يُنسى حين تغلق التبويب.</p>',
    engineTitle: 'استخدم المحرّك بنفسك',
    engineBody:
      'التحليل الذي تقوم عليه الأدوات الثلاث الأخيرة منشور كحزمة. يجد إيقاع الموسيقى، والقطعات في الفيديو، ويقيّم جودة الصورة — في المتصفح أو في Node، بلا خادم وبلا مفتاح API.',
    licenceNote:
      'مجاني للمشاريع الشخصية والدراسة والبحث والجمعيات الخيرية والمؤسسات العامة (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). الاستخدام التجاري يحتاج ترخيصًا — راسل <a href="mailto:info@life2film.com">info@life2film.com</a> وستحصل عليه على الأرجح.',
    markdownNote:
      'كل صفحة هنا متاحة أيضًا بصيغة markdown: أضف <code>.md</code> إلى عنوانها، أو اطلبها بترويسة <code>Accept: text/markdown</code>. و<a href="/llms.txt">ملخّص الموقع للوكلاء</a> يسرد كل شيء في ملف واحد.',
  },
  ru: {
    title: 'Бесплатные видеоинструменты в браузере — без загрузки и водяных знаков',
    description:
      'Обрезайте, сжимайте, конвертируйте и разделяйте видео, не загружая его никуда. Всё работает в браузере через WebCodecs: без ограничений по размеру, без водяных знаков и регистрации.',
    heading: 'Инструменты',
    lede: 'Видеоинструменты, которые работают на вашей собственной машине, во вкладке браузера. Ничего не загружается — потому они и бесплатны, без лимита размера и без водяных знаков.',
    open: 'Открыть →',
    groups: {
      everyday: { name: 'Каждый день', note: 'То, что материалу обычно нужно раньше всего остального.' },
      create: { name: 'Создать и оформить', note: 'Текст, субтитры, логотип, цвет, новый формат или видео с нуля.' },
      audio: { name: 'Звук и музыка', note: 'Для дорожки под картинкой или для песни самой по себе.' },
      engine: {
        name: 'Сделано на движке',
        note: 'Эти читают, что внутри видео, — ту часть, которую другие инструменты пропускают.',
      },
    },
    whyTitle: 'Зачем они',
    whyBody:
      '<p><a href="/ru/">Life2Film</a> анализирует материал и собирает из него монтаж. Этот движок — набор отделимых частей: одна находит бит в музыке, другая — склейки в видео, третья решает, какие моменты стоит оставить.</p><p>Каждая часть полезна сама по себе и достаточно мала, чтобы работать во вкладке браузера. Поэтому вместо описания того, что умеет движок, эти страницы дают его запустить.</p><p>Всё это работает без сервера. Ваш файл читается в память, анализируется WebAssembly, скомпилированным из того же Rust, что и приложение, и забывается, когда вы закрываете вкладку.</p>',
    engineTitle: 'Использовать движок самому',
    engineBody:
      'Анализ, на котором стоят последние три инструмента, опубликован как пакет. Он находит бит в музыке, склейки в видео и оценивает качество кадров — в браузере или в Node, без сервера и без ключа API.',
    licenceNote:
      'Бесплатно для личных проектов, учёбы, исследований, благотворительных и государственных организаций (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). Для коммерческого использования нужна лицензия — напишите на <a href="mailto:info@life2film.com">info@life2film.com</a>, и вы её, скорее всего, получите.',
    markdownNote:
      'Каждая страница здесь доступна и в markdown: добавьте <code>.md</code> к адресу или запросите с заголовком <code>Accept: text/markdown</code>. <a href="/llms.txt">Обзор сайта для агентов</a> перечисляет всё в одном файле.',
  },
  tr: {
    title: 'Tarayıcıda çalışan ücretsiz video araçları — yükleme yok, filigran yok',
    description:
      'Videoyu yüklemeden kırpın, sıkıştırın, dönüştürün ve bölün. Her şey WebCodecs ile tarayıcınızda çalışır: boyut sınırı yok, filigran yok, kayıt yok.',
    heading: 'Araçlar',
    lede: 'Kendi makinenizde, bir sekmede çalışan video araçları. Hiçbir şey yüklenmiyor — ücretsiz olmalarının, boyut sınırı taşımamalarının ve filigran eklememelerinin sebebi de bu.',
    open: 'Aç →',
    groups: {
      everyday: { name: 'Her gün', note: 'Çekimlerin genellikle her şeyden önce ihtiyaç duyduğu işler.' },
      create: { name: 'Oluştur ve biçimlendir', note: 'Metin, altyazı, logo, görünüm, yeni biçim ya da sıfırdan video.' },
      audio: { name: 'Ses ve müzik', note: 'Görüntünün altındaki parça ya da tek başına bir şarkı için.' },
      engine: {
        name: 'Motorla yapıldı',
        note: 'Bunlar videonun içindekini okur — diğer araçların atladığı kısım.',
      },
    },
    whyTitle: 'Neden varlar',
    whyBody:
      '<p><a href="/tr/">Life2Film</a> çekimleri analiz eder ve bir kurguya dönüştürür. O motor ayrılabilir parçalardan oluşur: biri müzikteki vuruşu bulur, biri videodaki kesmeleri, bir diğeri hangi anların saklanmaya değer olduğuna karar verir.</p><p>Her parça tek başına işe yarar ve bir tarayıcı sekmesinde çalışacak kadar küçüktür. Bu yüzden motorun ne yaptığını anlatmak yerine, bu sayfalar onu çalıştırmanıza izin veriyor.</p><p>Tümü sunucusuz çalışır. Dosyanız belleğe okunur, uygulamanın kullandığı Rust kodundan derlenen WebAssembly tarafından analiz edilir ve sekmeyi kapattığınızda unutulur.</p>',
    engineTitle: 'Motoru kendiniz kullanın',
    engineBody:
      'Son üç aracın arkasındaki analiz bir paket olarak yayımlandı. Müzikteki vuruşu, videodaki kesmeleri bulur ve kareleri görüntü kalitesine göre puanlar — tarayıcıda ya da Node içinde, sunucusuz ve API anahtarsız.',
    licenceNote:
      'Kişisel projeler, çalışma, araştırma, hayır kurumları ve kamu kurumları için ücretsiz (<a href="https://www.npmjs.com/package/life2film-engine">PolyForm Noncommercial</a>). Ticari kullanım lisans gerektirir — <a href="mailto:info@life2film.com">info@life2film.com</a> adresine yazın, büyük olasılıkla alırsınız.',
    markdownNote:
      'Buradaki her sayfa markdown olarak da var: adresin sonuna <code>.md</code> ekleyin ya da <code>Accept: text/markdown</code> başlığıyla isteyin. <a href="/llms.txt">Ajanlar için site özeti</a> her şeyi tek dosyada listeler.',
  },
};

/**
 * Strings the tools say while they work.
 *
 * These live in the client scripts, so they reach the browser through a data attribute rather than
 * an import — see `strings.ts`. Without them a page reads in the right language until you press the
 * button, and then switches to English, which is worse than not translating it at all.
 *
 * `{n}`, `{size}` and `{time}` are substituted at runtime.
 */
export interface ToolStatus {
  reading: string;
  decoding: string;
  loadingAnalyser: string;
  working: string;
  encoding: string;
  secondPass: string;
  saved: string;
  smaller: string;
  larger: string;
  sameSize: string;
  failed: string;
  cannotRead: string;
  noAudio: string;
  fits: string;
  stillOver: string;
  tryLower: string;
  /** The re-encode came out larger, so the download is the original. */
  keptOriginal: string;
  /** Beside «Saved»: the sound decoder gave up at {at}, and the film is silent after it. */
  soundEnds: string;
  /** The same for a reversed film: silent before {at}. */
  soundStarts: string;
}

export const STATUS: Record<Lang, ToolStatus> = {
  en: {
    reading: 'Reading file…',
    decoding: 'Decoding audio…',
    loadingAnalyser: 'Loading analyser…',
    working: 'Working — {n}%',
    encoding: 'Encoding — {n}%',
    secondPass: 'Second pass — {n}%',
    saved: 'Saved — {size}.',
    smaller: '{n}% smaller',
    larger: '{n}% larger — this file was already well compressed',
    sameSize: 'about the same size',
    failed: 'Failed — {reason}',
    cannotRead: 'Could not read that file — {reason}',
    noAudio: 'That file has no audio track, so there is nothing to extract.',
    fits: 'Fits {size} with {spare} to spare.',
    stillOver: 'Still {over} over {size} — try a lower resolution.',
    tryLower: 'Try a lower resolution, or keep the original.',
    keptOriginal: 'Already compressed optimally: a new copy came out {size}, larger, so the download is your original, unchanged.',
    soundEnds: 'The sound ends at {at}: this browser could not read the rest of it.',
    soundStarts: 'The sound starts at {at}: this browser could not read what comes before.',
  },
  es: {
    reading: 'Leyendo el archivo…',
    decoding: 'Decodificando el audio…',
    loadingAnalyser: 'Cargando el analizador…',
    working: 'Trabajando: {n}%',
    encoding: 'Codificando: {n}%',
    secondPass: 'Segunda pasada: {n}%',
    saved: 'Guardado: {size}.',
    smaller: '{n}% más pequeño',
    larger: '{n}% más grande: este archivo ya estaba bien comprimido',
    sameSize: 'prácticamente el mismo tamaño',
    failed: 'Falló: {reason}',
    cannotRead: 'No se pudo leer el archivo: {reason}',
    noAudio: 'Ese archivo no tiene pista de audio, así que no hay nada que extraer.',
    fits: 'Cabe en {size} con {spare} de margen.',
    stillOver: 'Todavía {over} por encima de {size}: prueba una resolución menor.',
    tryLower: 'Prueba una resolución menor, o quédate con el original.',
    keptOriginal: 'Ya está comprimido de forma óptima: una copia nueva salió de {size}, más grande, así que la descarga es tu original, sin cambios.',
    soundEnds: 'El sonido termina en {at}: este navegador no pudo leer el resto.',
    soundStarts: 'El sonido empieza en {at}: este navegador no pudo leer lo anterior.',
  },
  pt: {
    reading: 'Lendo o arquivo…',
    decoding: 'Decodificando o áudio…',
    loadingAnalyser: 'Carregando o analisador…',
    working: 'Trabalhando: {n}%',
    encoding: 'Codificando: {n}%',
    secondPass: 'Segunda passagem: {n}%',
    saved: 'Salvo: {size}.',
    smaller: '{n}% menor',
    larger: '{n}% maior: este arquivo já estava bem comprimido',
    sameSize: 'praticamente o mesmo tamanho',
    failed: 'Falhou: {reason}',
    cannotRead: 'Não foi possível ler o arquivo: {reason}',
    noAudio: 'Esse arquivo não tem faixa de áudio, então não há o que extrair.',
    fits: 'Cabe em {size} com {spare} de folga.',
    stillOver: 'Ainda {over} acima de {size}: tente uma resolução menor.',
    tryLower: 'Tente uma resolução menor, ou fique com o original.',
    keptOriginal: 'Já está comprimido da melhor forma: uma nova cópia saiu com {size}, maior, então o download é o seu original, sem mudanças.',
    soundEnds: 'O som termina em {at}: este navegador não conseguiu ler o resto.',
    soundStarts: 'O som começa em {at}: este navegador não conseguiu ler o que vem antes.',
  },
  id: {
    reading: 'Membaca berkas…',
    decoding: 'Mendekode audio…',
    loadingAnalyser: 'Memuat penganalisis…',
    working: 'Memproses: {n}%',
    encoding: 'Mengodekan: {n}%',
    secondPass: 'Lintasan kedua: {n}%',
    saved: 'Tersimpan: {size}.',
    smaller: '{n}% lebih kecil',
    larger: '{n}% lebih besar: berkas ini memang sudah terkompres dengan baik',
    sameSize: 'kira-kira sama besarnya',
    failed: 'Gagal: {reason}',
    cannotRead: 'Tidak bisa membaca berkas itu: {reason}',
    noAudio: 'Berkas itu tidak punya jalur audio, jadi tidak ada yang bisa diambil.',
    fits: 'Muat dalam {size} dengan sisa {spare}.',
    stillOver: 'Masih {over} di atas {size}: coba resolusi lebih rendah.',
    tryLower: 'Coba resolusi lebih rendah, atau pakai yang asli.',
    keptOriginal: 'Sudah terkompres optimal: salinan baru jadi {size}, lebih besar, jadi yang diunduh adalah berkas asli Anda tanpa perubahan.',
    soundEnds: 'Suaranya berakhir di {at}: peramban ini tidak bisa membaca sisanya.',
    soundStarts: 'Suaranya mulai di {at}: peramban ini tidak bisa membaca bagian sebelumnya.',
  },
  ar: {
    reading: 'جارٍ قراءة الملف…',
    decoding: 'جارٍ فك ترميز الصوت…',
    loadingAnalyser: 'جارٍ تحميل المحلّل…',
    working: 'جارٍ العمل: {n}%',
    encoding: 'جارٍ الترميز: {n}%',
    secondPass: 'التمريرة الثانية: {n}%',
    saved: 'حُفظ: {size}.',
    smaller: 'أصغر بنسبة {n}%',
    larger: 'أكبر بنسبة {n}%: هذا الملف كان مضغوطًا جيدًا أصلًا',
    sameSize: 'الحجم نفسه تقريبًا',
    failed: 'أخفق: {reason}',
    cannotRead: 'تعذّرت قراءة هذا الملف: {reason}',
    noAudio: 'لا يحتوي هذا الملف على مسار صوتي، فلا شيء لاستخراجه.',
    fits: 'يسع في {size} مع فائض {spare}.',
    stillOver: 'ما زال يتجاوز {size} بمقدار {over}: جرّب دقة أقل.',
    tryLower: 'جرّب دقة أقل، أو أبقِ الملف الأصلي.',
    keptOriginal: 'مضغوط على النحو الأمثل أصلًا: خرجت النسخة الجديدة بحجم {size}، أي أكبر، لذا التنزيل هو ملفك الأصلي دون تغيير.',
    soundEnds: 'ينتهي الصوت عند {at}: لم يتمكن هذا المتصفح من قراءة الباقي.',
    soundStarts: 'يبدأ الصوت عند {at}: لم يتمكن هذا المتصفح من قراءة ما قبله.',
  },
  ru: {
    reading: 'Читаем файл…',
    decoding: 'Декодируем звук…',
    loadingAnalyser: 'Загружаем анализатор…',
    working: 'Работаем: {n}%',
    encoding: 'Кодируем: {n}%',
    secondPass: 'Второй проход: {n}%',
    saved: 'Сохранено: {size}.',
    smaller: 'на {n}% меньше',
    larger: 'на {n}% больше: этот файл уже был хорошо сжат',
    sameSize: 'примерно тот же размер',
    failed: 'Не получилось: {reason}',
    cannotRead: 'Не удалось прочитать файл: {reason}',
    noAudio: 'В этом файле нет звуковой дорожки, извлекать нечего.',
    fits: 'Помещается в {size}, запас {spare}.',
    stillOver: 'Всё ещё на {over} больше {size}: попробуйте меньшее разрешение.',
    tryLower: 'Попробуйте меньшее разрешение или оставьте оригинал.',
    keptOriginal: 'Уже сжат оптимально: новая копия вышла {size}, больше исходника, поэтому скачается ваш оригинал без изменений.',
    soundEnds: 'Звук заканчивается на {at}: этот браузер не смог прочитать остальное.',
    soundStarts: 'Звук начинается с {at}: этот браузер не смог прочитать то, что раньше.',
  },
  tr: {
    reading: 'Dosya okunuyor…',
    decoding: 'Ses çözülüyor…',
    loadingAnalyser: 'Çözümleyici yükleniyor…',
    working: 'Çalışıyor: %{n}',
    encoding: 'Kodlanıyor: %{n}',
    secondPass: 'İkinci geçiş: %{n}',
    saved: 'Kaydedildi: {size}.',
    smaller: '%{n} daha küçük',
    larger: '%{n} daha büyük: bu dosya zaten iyi sıkıştırılmıştı',
    sameSize: 'aşağı yukarı aynı boyut',
    failed: 'Başarısız: {reason}',
    cannotRead: 'Bu dosya okunamadı: {reason}',
    noAudio: 'Bu dosyada ses kanalı yok, çıkarılacak bir şey de yok.',
    fits: '{size} içine {spare} boşlukla sığıyor.',
    stillOver: '{size} sınırını hâlâ {over} aşıyor: daha düşük bir çözünürlük deneyin.',
    tryLower: 'Daha düşük bir çözünürlük deneyin ya da özgün dosyayı saklayın.',
    keptOriginal: 'Zaten en iyi şekilde sıkıştırılmış: yeni kopya {size} çıktı, daha büyük, bu yüzden indirilen dosya özgün dosyanızdır, değişmeden.',
    soundEnds: 'Ses {at} noktasında bitiyor: bu tarayıcı gerisini okuyamadı.',
    soundStarts: 'Ses {at} noktasında başlıyor: bu tarayıcı öncesini okuyamadı.',
  },
};

/** The hub's last group: tools whose home is another of our sites, read from the shared registry. */
export const ELSEWHERE: Record<Lang, { name: string; note: string }> = {
  en: { name: 'On our other sites', note: 'The same team. Most of these run in your browser; a few need our server. For AI video: prompts, reference frames, captions.' },
  ru: { name: 'На наших других сайтах', note: 'Та же команда. Большинство работает прямо в браузере, некоторым нужен наш сервер. Для AI-видео: промпты, опорные кадры, подписи.' },
  es: { name: 'En nuestros otros sitios', note: 'El mismo equipo. La mayoría funciona en tu navegador; algunas necesitan nuestro servidor. Para video con IA: prompts, fotogramas de referencia, subtítulos.' },
  pt: { name: 'Nos nossos outros sites', note: 'A mesma equipe. A maioria roda no seu navegador; algumas precisam do nosso servidor. Para vídeo com IA: prompts, quadros de referência, legendas.' },
  id: { name: 'Di situs kami yang lain', note: 'Tim yang sama. Sebagian besar berjalan di browser Anda; beberapa memerlukan server kami. Untuk video AI: prompt, frame referensi, teks.' },
  tr: { name: 'Diğer sitelerimizde', note: 'Aynı ekip. Çoğu tarayıcınızda çalışır; birkaçı sunucumuza ihtiyaç duyar. Yapay zekâ videosu için: istemler, referans kareler, altyazılar.' },
  ar: { name: 'على مواقعنا الأخرى', note: 'الفريق نفسه. معظمها يعمل في متصفحك، وبعضها يحتاج إلى خادمنا. لفيديو الذكاء الاصطناعي: الأوامر والإطارات المرجعية والترجمات.' },
};

/**
 * Beside the QR on a computer, after a result: one email with the App Store link to open on the iPhone
 * (POST /api/phone-link). `android` switches the card to the Android waitlist for people without an iPhone.
 */
export const PHONE_LINK: Record<Lang, { lead: string; cta: string; note: string; done: string; fail: string; android: string }> = {
  en: {
    lead: 'Point your phone camera at the code, or get the link by email:',
    cta: 'Email me the link',
    note: 'One email with the App Store link, nothing else.',
    done: 'Sent. Open it on your iPhone.',
    fail: "That didn't go through. Try again in a minute.",
    android: 'On Android? Get notified when it comes out',
  },
  ru: {
    lead: 'Наведите камеру телефона на код или получите ссылку на почту:',
    cta: 'Прислать ссылку',
    note: 'Одно письмо со ссылкой в App Store, больше ничего.',
    done: 'Отправили. Откройте письмо на iPhone.',
    fail: 'Не получилось отправить. Попробуйте через минуту.',
    android: 'У вас Android? Напишем, когда выйдет',
  },
  es: {
    lead: 'Apunta la cámara del teléfono al código o recibe el enlace por email:',
    cta: 'Enviarme el enlace',
    note: 'Un solo email con el enlace al App Store, nada más.',
    done: 'Enviado. Ábrelo en tu iPhone.',
    fail: 'No se pudo enviar. Inténtalo de nuevo en un minuto.',
    android: '¿Usas Android? Te avisamos cuando salga',
  },
  pt: {
    lead: 'Aponte a câmera do celular para o código ou receba o link por e-mail:',
    cta: 'Enviar o link',
    note: 'Um único e-mail com o link da App Store, nada mais.',
    done: 'Enviado. Abra no seu iPhone.',
    fail: 'Não foi possível enviar. Tente de novo em um minuto.',
    android: 'Usa Android? Avisamos quando sair',
  },
  id: {
    lead: 'Arahkan kamera ponsel ke kode, atau terima tautannya lewat email:',
    cta: 'Kirim tautannya',
    note: 'Satu email berisi tautan App Store, tidak lebih.',
    done: 'Terkirim. Buka di iPhone Anda.',
    fail: 'Gagal mengirim. Coba lagi sebentar lagi.',
    android: 'Pakai Android? Kami kabari saat rilis',
  },
  tr: {
    lead: 'Telefon kamerasını koda tutun ya da bağlantıyı e-postayla alın:',
    cta: 'Bağlantıyı gönder',
    note: "App Store bağlantısını içeren tek bir e-posta, başka bir şey değil.",
    done: "Gönderildi. iPhone'unuzda açın.",
    fail: 'Gönderilemedi. Bir dakika sonra tekrar deneyin.',
    android: 'Android mi kullanıyorsunuz? Çıkınca haber verelim',
  },
  ar: {
    lead: 'وجّه كاميرا الهاتف إلى الرمز، أو استلم الرابط بالبريد:',
    cta: 'أرسل لي الرابط',
    note: 'رسالة واحدة فيها رابط App Store، لا أكثر.',
    done: 'أُرسلت. افتحها على iPhone.',
    fail: 'تعذّر الإرسال. حاول مرة أخرى بعد دقيقة.',
    android: 'تستخدم Android؟ نخبرك عند صدوره',
  },
};
