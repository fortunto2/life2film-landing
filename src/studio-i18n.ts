import type { Lang } from './i18n';

/** Copy for /studio, kept apart from the main bundle — it is long and page-specific. */
export const studio: Record<string, Record<string, string>> = {
  en: {
    metaTitle: 'Life2Film Studio — the agent-first video editor for Mac (beta)',
    metaDesc:
      'A native Mac video editor that is a companion to Claude and other AI agents: the agent reads the film, looks at frames and proposes cuts you accept. Plays from the original files, mixes through live CLAP plugins, exports for YouTube and Reels.',
    badge: 'Public beta',
    badgeVersion: 'Public beta · {version}',
    title: 'The agent-first video editor',
    kicker: 'Life2Film Studio',
    lede:
      'A native Mac editor that is a companion to Claude and other AI agents. Your agent reads the film, looks at frames, measures the sound and proposes cuts. Every proposal is drawn on the timeline and you play it before you accept it. Open a folder of footage and its clips are on a timeline, ready to cut by hand or with the agent. The film plays from your original footage: no proxies, no import, no upload.',
    ctaDownload: 'Download for Mac',
    ctaAgent: 'Add to your agent',
    ctaReleases: 'All releases',
    ctaNote: 'Apple Silicon · macOS 15 or later · free while in beta',
    versionLine: 'Version {version}, {date}',
    newTitle: 'New in {version}',
    newAll: 'All releases and their notes',
    filmPlay: 'Watch the 1.5-minute film',
    filmCaption: 'Recorded as it ran: two agents cut a 52-minute travel film, trim, dissolve and lay the music, and the music ducks under the voice.',
    shotSound: 'The Sound workspace: a strip per lane and one for the selected piece, each with its own chain of plugins, and the master.',
    shotAgent: 'A proposal from Claude on the timeline: what goes is hatched, the note says why, and Preview shows the film as proposed before you accept.',
    shotWords: 'Every subtitle line in film order. Edit a line where it stands, or click it to go to its moment.',

    installTitle: 'Install',
    installBrew: 'With Homebrew:',
    installDmg:
      'Or download the DMG and drag the app into Applications. It is signed with a Developer ID and notarised by Apple, so it opens without Gatekeeper warnings. There is nothing to install first.',

    doesTitle: 'What it does',
    d1t: 'Plays the originals',
    d1d: 'Open a folder of footage and its clips are laid on a timeline in the order they were shot; a first cut of the best moments follows, as a film of its own. A film is a small .otio file that points at your footage. Studio plays it as it is, MKV included, and nothing is copied or transcoded on a full disk. An hour-long cut over MKV files takes a few seconds to open the first time and under a second after that.',
    d2t: 'Edits the file, not a project',
    d2d: 'Blade, ripple, slip, speed, dissolves, B-roll, voice-over, chapters and scenes. Every edit is written to the .otio at once and can be undone until you quit. The same file opens in other editors through an interchange copy. An upright film stands beside the timeline at the full height of the window; one button turns the window either way.',
    d3t: 'Lets an agent in',
    d3d: 'An MCP door with twelve tools: read the film, look at frames, read loudness, propose edits. A proposal is drawn on the timeline and can be played before you accept it. The agent never writes the film itself.',

    featTitle: 'In the window',
    f1t: 'Sound like a DAW',
    f1d: 'CLAP plugins run in the playback path, on a lane, on the master or on one piece of sound. With the free plugins installed you hear what the export renders as the film plays; without them, one click renders the mix so you hear it whole. Another brings the mix to -16 LUFS by measurement, or as near as peaks under -1 dB allow.',
    pluginsNote: 'The effects are SuperDuper DSP: 36 free, open-source audio plugins in Rust (CLAP, VST3, AU) that also work in any DAW.',
    pluginsLink: 'Get the plugins',
    f2t: 'Words and subtitles',
    f2d: 'Subtitle, caption and title lanes follow the picture through cuts, moves and changes of speed. Lines are edited in place and burned into the picture; subtitles and captions are written as .srt too, per lane.',
    f3t: 'Inside a source',
    f3d: 'Open any shot to see its whole file, which stretches the film already uses and which are left, then insert a stretch or lay it over as B-roll.',
    f4t: 'Export places',
    f4d: 'YouTube, vertical, a small copy for a messenger, a master, a review copy with the clock burned in. The film and the master are 1920 by 1080, or 1080 by 1920 for upright footage, at 59.94 fps. Tick several and they are written one after another. The whole film for YouTube comes with its subtitles, chapters and a map of the film beside it.',
    f5t: 'Notes that stay put',
    f5d: 'Pin a note to a moment or paste a list of timecodes from a viewing. Each note stays on its frame through edits, or says that the frame has left the film, and the agent reads them as its brief.',
    f6t: 'Clips from your iPhone',
    f6d: 'Take a day of clips straight from Life2Film on your iPhone over your own network, with no cloud in between. The phone shows an access token, and Studio asks for it once.',

    agentTitle: 'Bring your own agent',
    agentBody:
      'Studio holds no model and no key. The door is a command-line program inside the app that speaks MCP over stdio, so there is no port and nothing listening. With Studio in Applications and Claude Code installed (the agent guide has both lines), one command tells Claude Code where the door is; it downloads nothing:',
    agentAfter:
      'Then ask it to review a cut or direct a film. It reads the timeline, looks at frames and proposes; while the film is open in Studio, only you accept. The frames and words it reads go to the agent you connected. The Notes panel can also call Claude Code on your Mac with one click.',
    agentLink: 'The agent guide: tools, the skill, the working loop',

    phoneTitle: 'With the iPhone app',
    phoneBody:
      'Life2Film on the iPhone finds the moments worth keeping in a day of clips and cuts a first film to the beat, on the phone. Studio takes the same day further on the Mac: the clips come over from the phone or from Photos, laid in the order shot, ready for you and an agent to cut.',
    phoneCta: 'Life2Film for iPhone',

    betaTitle: 'Still a beta',
    betaBody:
      'This is a new native app that replaces the earlier Studio. It edits the .otio file and never your footage: originals are only read. Expect rough edges. The earlier app stays in the release list as 0.3.',
    betaContact: 'Found something broken?',
    countsBody:
      'Studio counts, with no names, files or words, how many people open it and which parts they use (a film opened, an agent let in, a film written), so we know what to fix first. Life2Film Studio > Share Anonymous Usage Counts turns it off. Once a day it also reads the public list of releases on GitHub, to tell you of a new version; that request says nothing about you, and Tell Me About New Versions turns it off.',
  },
  ru: {
    metaTitle: 'Life2Film Studio — видеоредактор для Mac, где монтирует агент (бета)',
    metaDesc:
      'Нативный видеоредактор для Mac в паре с Claude и другими ИИ-агентами: агент читает фильм, смотрит кадры и предлагает склейки, а вы их принимаете. Играет прямо с исходных файлов, сводит звук через живые CLAP-плагины, экспортирует для YouTube и Reels.',
    badge: 'Открытая бета',
    badgeVersion: 'Открытая бета · {version}',
    title: 'Видеоредактор, где монтирует агент',
    kicker: 'Life2Film Studio',
    lede:
      'Нативный редактор для Mac в паре с Claude и другими ИИ-агентами. Агент читает фильм, смотрит кадры, меряет звук и предлагает склейки. Каждое предложение рисуется на таймлайне, и вы проигрываете его, прежде чем принять. Откройте папку с роликами, и клипы уже лежат на таймлайне: режьте руками или вместе с агентом. Фильм играет прямо с ваших исходников: без прокси, без импорта, без загрузки.',
    ctaDownload: 'Скачать для Mac',
    ctaAgent: 'Подключить к агенту',
    ctaReleases: 'Все версии',
    ctaNote: 'Apple Silicon · macOS 15 или новее · бесплатно на время беты',
    versionLine: 'Версия {version}, {date}',
    newTitle: 'Что нового в {version}',
    newAll: 'Все версии и что в них',
    filmPlay: 'Смотреть ролик, 1,5 минуты',
    filmCaption: 'Записано вживую: два агента монтируют 52-минутный фильм о поездке, подрезают, ставят переход и музыку, а музыка уходит под голос.',
    shotSound: 'Раздел «Звук»: полоса на каждую дорожку и на выбранный кусок, у каждой своя цепочка плагинов, и мастер.',
    shotAgent: 'Предложение Claude на таймлайне: что уходит, заштриховано, в заметке сказано почему, а Preview показывает фильм таким, как предложено, до того как вы примете.',
    shotWords: 'Все строки субтитров в порядке фильма. Правьте строку на месте или нажмите на неё, чтобы перейти к её моменту.',

    installTitle: 'Установка',
    installBrew: 'Через Homebrew:',
    installDmg:
      'Или скачайте DMG и перетащите приложение в «Программы». Оно подписано Developer ID и заверено Apple, поэтому открывается без предупреждений Gatekeeper. Ставить заранее ничего не нужно.',

    doesTitle: 'Что он делает',
    d1t: 'Играет исходники',
    d1d: 'Откройте папку с роликами, и клипы лягут на таймлайн в том порядке, в каком снимались; следом отдельным фильмом появится первый монтаж из лучших моментов. Фильм — это маленький файл .otio, который ссылается на ваши исходники. Studio играет их как есть, MKV тоже, и на полном диске ничего не копируется и не перекодируется. Часовой монтаж из файлов MKV в первый раз открывается несколько секунд, потом меньше чем за секунду.',
    d2t: 'Правит файл, а не проект',
    d2d: 'Разрез, сдвиг со сдвигом соседей, slip, скорость, наплывы, перебивки, закадровый голос, главы и сцены. Каждая правка сразу пишется в .otio, и её можно отменить, пока приложение не закрыто. Тот же файл открывается в других редакторах через копию для обмена. Вертикальный фильм стоит рядом с таймлайном во всю высоту окна; раскладку меняет одна кнопка.',
    d3t: 'Пускает агента',
    d3d: 'MCP-вход с двенадцатью инструментами: прочитать фильм, посмотреть кадры, измерить громкость, предложить правки. Предложение рисуется на таймлайне, и его можно проиграть до того, как принять. Сам фильм агент не пишет никогда.',

    featTitle: 'В окне',
    f1t: 'Звук как в DAW',
    f1d: 'CLAP-плагины работают прямо в тракте воспроизведения: на дорожке, на мастере или на одном куске звука. С установленными бесплатными плагинами вы слышите при просмотре то же, что уйдёт в экспорт; без них одна кнопка сводит микс, и он звучит целиком. Другая кнопка по замеру приводит микс к -16 LUFS или настолько близко, насколько позволяют пики ниже -1 дБ.',
    pluginsNote: 'Эффекты — это SuperDuper DSP: 36 бесплатных плагинов с открытым кодом на Rust (CLAP, VST3, AU), они работают и в любой DAW.',
    pluginsLink: 'Скачать плагины',
    f2t: 'Слова и субтитры',
    f2d: 'Дорожки субтитров, подписей и титров идут за картинкой, когда вы режете, переставляете и меняете скорость. Строки правятся на месте и вжигаются в картинку; субтитры и подписи пишутся ещё и в .srt, для каждой дорожки отдельно.',
    f3t: 'Внутри исходника',
    f3d: 'Откройте любой план и увидите весь его файл: какие куски фильм уже взял, какие остались. Вставьте кусок или положите его поверх перебивкой.',
    f4t: 'Куда экспортировать',
    f4d: 'YouTube, вертикаль, лёгкая копия для мессенджера, мастер, копия для просмотра с таймкодом поверх. Фильм и мастер пишутся в 1920 на 1080, а из вертикальных съёмок в 1080 на 1920, 59,94 кадра в секунду. Отметьте несколько, и они запишутся одна за другой. Рядом с целым фильмом для YouTube лягут субтитры, главы и карта фильма.',
    f5t: 'Заметки, которые не съезжают',
    f5d: 'Приколите заметку к моменту или вставьте список таймкодов после просмотра. Каждая заметка остаётся на своём кадре при правках или говорит, что кадра в фильме больше нет, и агент читает их как задание.',
    f6t: 'Клипы с iPhone',
    f6d: 'Заберите день клипов прямо из Life2Film на iPhone по вашей же сети, без облака посередине. Телефон показывает токен доступа, Studio спрашивает его один раз.',

    agentTitle: 'Свой агент',
    agentBody:
      'В Studio нет ни модели, ни ключа. Вход — это консольная программа внутри приложения, она говорит по MCP через stdio, так что нет ни порта, ни чего-то слушающего. Когда Studio лежит в «Программах» и установлен Claude Code (в руководстве для агентов есть обе строки), одна команда говорит Claude Code, где вход; она ничего не скачивает:',
    agentAfter:
      'Дальше попросите его разобрать монтаж или срежиссировать фильм. Он читает таймлайн, смотрит кадры и предлагает; пока фильм открыт в Studio, принимаете только вы. Кадры и слова, которые он читает, уходят к тому агенту, которого вы подключили. Из панели заметок можно одной кнопкой позвать Claude Code на вашем Mac.',
    agentLink: 'Руководство для агентов: инструменты, скилл, рабочий цикл',

    phoneTitle: 'Вместе с приложением для iPhone',
    phoneBody:
      'Life2Film на iPhone находит в дне клипов моменты, которые стоит оставить, и прямо на телефоне собирает первый фильм под бит. Studio ведёт тот же день дальше на Mac: клипы приходят с телефона или из «Фото», лежат в порядке съёмки и готовы к монтажу, вашему и агента.',
    phoneCta: 'Life2Film для iPhone',

    betaTitle: 'Пока бета',
    betaBody:
      'Это новое нативное приложение на смену прежнему Studio. Оно правит файл .otio и никогда не трогает ваши ролики: исходники только читаются. Шероховатости будут. Прежнее приложение осталось в списке версий как 0.3.',
    betaContact: 'Что-то сломалось?',
    countsBody:
      'Studio считает, без имён, файлов и слов, сколько людей его открывают и какими частями пользуются (открыт фильм, пущен агент, записан фильм), чтобы мы знали, что чинить первым. Выключается в Life2Film Studio > Share Anonymous Usage Counts. Раз в день приложение также читает открытый список версий на GitHub, чтобы сказать о новой; о вас в этом запросе ничего нет, выключается в Tell Me About New Versions.',
  },
  tr: {
    metaTitle: "Life2Film Studio — Mac için ajan öncelikli video düzenleyici (beta)",
    metaDesc:
      "Claude ve diğer yapay zekâ ajanlarıyla birlikte çalışan yerel bir Mac video düzenleyici: ajan filmi okur, karelere bakar ve kesimler önerir, siz onaylarsınız. Orijinal dosyalardan oynatır, sesi canlı CLAP eklentileriyle karıştırır, YouTube ve Reels için dışa aktarır.",
    badge: "Herkese açık beta",
    badgeVersion: "Herkese açık beta · {version}",
    title: "Ajan öncelikli video düzenleyici",
    kicker: "Life2Film Studio",
    lede:
      "Claude ve diğer yapay zekâ ajanlarıyla birlikte çalışan yerel bir Mac düzenleyici. Ajanınız filmi okur, karelere bakar, sesi ölçer ve kesimler önerir. Her öneri zaman çizelgesine çizilir ve kabul etmeden önce oynatırsınız. Bir çekim klasörü açın, klipleri zaman çizelgesinde hazır: elle ya da ajanla kesin. Film orijinal çekimlerinizden oynar: proxy yok, içe aktarma yok, yükleme yok.",
    ctaDownload: "Mac için indir",
    ctaAgent: "Ajanına ekle",
    ctaReleases: "Tüm sürümler",
    ctaNote: "Apple Silicon · macOS 15 veya üstü · beta boyunca ücretsiz",
    versionLine: "Sürüm {version}, {date}",
    newTitle: "{version} sürümünde yeni",
    newAll: "Tüm sürümler ve notları",
    filmPlay: "1,5 dakikalık filmi izle",
    filmCaption: "Çalışırken kaydedildi: iki ajan 52 dakikalık bir seyahat filmini kurguluyor, kırpıyor, geçiş ve müzik ekliyor; müzik sesin altına iniyor.",
    shotSound: "Ses çalışma alanı: her kanal ve seçili parça için bir şerit, her birinin kendi eklenti zinciri ve ana çıkış.",
    shotAgent: "Zaman çizelgesinde Claude'un bir önerisi: çıkacak kısım taranmış, not nedenini söylüyor ve Preview, kabul etmeden önce filmi önerildiği hâliyle gösteriyor.",
    shotWords: "Film sırasıyla tüm altyazı satırları. Bir satırı yerinde düzenleyin ya da o âna gitmek için tıklayın.",

    installTitle: "Kurulum",
    installBrew: "Homebrew ile:",
    installDmg:
      "Ya da DMG'yi indirip uygulamayı Uygulamalar'a sürükleyin. Developer ID ile imzalı ve Apple tarafından onaylı olduğu için Gatekeeper uyarısı olmadan açılır. Önceden kurulacak bir şey yok.",

    doesTitle: "Ne yapar",
    d1t: "Orijinalleri oynatır",
    d1d: "Bir çekim klasörü açın, klipler çekildikleri sırayla zaman çizelgesine dizilir; ardından en iyi anlardan bir ilk kurgu, ayrı bir film olarak gelir. Film, çekimlerinize işaret eden küçük bir .otio dosyasıdır. Studio onu olduğu gibi oynatır, MKV dahil; dolu bir diskte hiçbir şey kopyalanmaz ya da dönüştürülmez. MKV dosyalarından bir saatlik kurgu ilk seferde birkaç saniyede, sonra bir saniyeden kısa sürede açılır.",
    d2t: "Projeyi değil, dosyayı düzenler",
    d2d: "Kesme, ripple, slip, hız, geçişler, ara planlar, dış ses, bölümler ve sahneler. Her düzenleme hemen .otio dosyasına yazılır ve uygulamadan çıkana kadar geri alınabilir. Aynı dosya bir aktarım kopyasıyla başka düzenleyicilerde de açılır. Dikey bir film, zaman çizelgesinin yanında pencere boyunca durur; tek bir düğme yerleşimi değiştirir.",
    d3t: "Ajanı içeri alır",
    d3d: "On iki araçlı bir MCP kapısı: filmi oku, karelere bak, ses yüksekliğini ölç, düzenleme öner. Öneri zaman çizelgesine çizilir ve kabul etmeden önce oynatılabilir. Ajan filmi asla kendisi yazmaz.",

    featTitle: "Pencerede",
    f1t: "DAW gibi ses",
    f1d: "CLAP eklentileri oynatma yolunda çalışır: bir kanalda, ana çıkışta ya da tek bir ses parçasında. Ücretsiz eklentiler kuruluysa film oynarken dışa aktarılacak sesi duyarsınız; kurulu değilse tek tık miksi hazırlar ve bütünüyle dinlersiniz. Bir başka tık, ölçerek miksi -16 LUFS'a ya da -1 dB altındaki tepelerin izin verdiği kadar yakınına getirir.",
    pluginsNote: "Efektler SuperDuper DSP: Rust ile yazılmış 36 ücretsiz, açık kaynak ses eklentisi (CLAP, VST3, AU), her DAW'da da çalışır.",
    pluginsLink: "Eklentileri al",
    f2t: "Sözler ve altyazılar",
    f2d: "Altyazı, açıklama ve başlık kanalları kesme, taşıma ve hız değişikliklerinde görüntüyü izler. Satırlar yerinde düzenlenir ve görüntüye yakılır; altyazılar ve açıklamalar kanal başına .srt olarak da yazılır.",
    f3t: "Kaynağın içinde",
    f3d: "Herhangi bir planı açıp dosyasının tamamını görün: filmin hangi kısımları zaten kullandığını, hangilerinin kaldığını. Bir kısmı araya ekleyin ya da ara plan olarak üstüne koyun.",
    f4t: "Dışa aktarma yerleri",
    f4d: "YouTube, dikey, mesajlaşma için küçük bir kopya, master, saati üzerine yakılmış bir inceleme kopyası. Film ve master 1920 x 1080, dikey çekimlerde 1080 x 1920, saniyede 59,94 karedir. Birkaçını işaretleyin, art arda yazılır. YouTube için filmin tamamı altyazıları, bölümleri ve haritasıyla birlikte gelir.",
    f5t: "Yerinde duran notlar",
    f5d: "Bir âna not iliştirin ya da izlemeden kalan zaman kodu listesini yapıştırın. Her not düzenlemeler boyunca kendi karesinde kalır ya da karenin filmden çıktığını söyler ve ajan onları görev olarak okur.",
    f6t: "iPhone'unuzdan klipler",
    f6d: "Bir günün kliplerini iPhone'daki Life2Film'den kendi ağınız üzerinden doğrudan alın; arada bulut olmadan. Telefon bir erişim anahtarı gösterir, Studio onu bir kez sorar.",

    agentTitle: "Kendi ajanını getir",
    agentBody:
      "Studio'da ne model ne anahtar var. Kapı, uygulamanın içinde stdio üzerinden MCP konuşan bir komut satırı programıdır; port yok, dinleyen hiçbir şey yok. Studio Uygulamalar'da ve Claude Code kuruluyken (ajan rehberinde iki satır da var), tek bir komut Claude Code'a kapının yerini söyler; hiçbir şey indirmez:",
    agentAfter:
      "Sonra ondan bir kurguyu incelemesini ya da bir filmi yönetmesini isteyin. Zaman çizelgesini okur, karelere bakar ve önerir; film Studio'da açıkken kabul eden yalnızca sizsiniz. Okuduğu kareler ve sözler, bağladığınız ajana gider. Notlar panelinden Mac'inizdeki Claude Code'u tek tıkla da çağırabilirsiniz.",
    agentLink: "Ajan rehberi: araçlar, beceri, çalışma döngüsü",

    phoneTitle: "iPhone uygulamasıyla",
    phoneBody:
      "iPhone'daki Life2Film bir günün kliplerinde saklanmaya değer anları bulur ve ilk filmi telefonda, ritme göre keser. Studio aynı günü Mac'te ileri taşır: klipler telefondan ya da Fotoğraflar'dan gelir, çekim sırasıyla dizilir, size ve ajana kesilmeye hazırdır.",
    phoneCta: "iPhone için Life2Film",

    betaTitle: "Hâlâ beta",
    betaBody:
      "Bu, önceki Studio'nun yerini alan yeni bir yerel uygulama. .otio dosyasını düzenler, çekimlerinize asla dokunmaz: orijinaller yalnızca okunur. Pürüzler olacaktır. Önceki uygulama sürüm listesinde 0.3 olarak duruyor.",
    betaContact: "Bozuk bir şey mi buldunuz?",
    countsBody:
      "Studio, isim, dosya ya da söz olmadan, kaç kişinin onu açtığını ve hangi kısımlarını kullandığını sayar (film açıldı, ajan içeri alındı, film yazıldı); böylece önce neyi düzelteceğimizi biliriz. Life2Film Studio > Share Anonymous Usage Counts ile kapatılır. Günde bir kez de yeni bir sürümü haber vermek için GitHub'daki herkese açık sürüm listesini okur; bu istekte sizinle ilgili hiçbir şey yoktur, Tell Me About New Versions ile kapatılır.",
  },
};

export function useStudio(lang: Lang) {
  return function s(key: string): string {
    return studio[lang]?.[key] ?? studio.en[key] ?? key;
  };
}
