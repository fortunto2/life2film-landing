import type { ToolTranslations } from '../tools-i18n';

/** Speech, text, recording and sound tools (20 Nov 2026), apart so tr.ts stays under 1000 lines. */
export const trText: ToolTranslations = {
  'auto-subtitles': {
    searchPhrase: 'Otomatik altyazı oluşturucu online',
    title: 'Otomatik Altyazı Online Ücretsiz — Whisper ile videodan SRT',
    description:
      'Bir videonun altyazısını otomatik, online ve ücretsiz oluşturun: Whisper tarayıcınızda çalışır ve zamanlamalı SRT veya VTT yazar, 99 dilde. Video yüklenmez; model bir kez iner.',
    heading: 'Otomatik',
    accent: 'altyazı',
    lede: 'Konuşmayı, videoyu hiçbir yere göndermeden zamanlamalı altyazıya çevirin.',
    blurb: 'Whisper ile tarayıcıda konuşmadan SRT veya VTT, sonra tek tıkla videoya gömün.',
    featureList: [
      'Sekmede Whisper base (hızlı) veya small (daha doğru)',
      '15 dilde konuşma, dil listeden seçilir',
      'Zamanlamalı, okunur satırlı SRT ve WebVTT',
      'Video yüklenmez; model bir kez iner',
    ],
    faq: [
      {
        q: 'Ne kadar doğru?',
        a: 'Küçük boyutlarda Whisper: net konuşma neredeyse temiz çıkar; gürültü, üst üste sesler ve isimler kontrol ister.',
      },
      {
        q: 'Videom yükleniyor mu?',
        a: 'Hayır. İnternetten yalnızca model dosyaları gelir (Hugging Face); ses bilgisayarınızda yazıya dökülür.',
      },
    ],
  },
  'add-text-to-video': {
    searchPhrase: 'Videoya yazı ekleme online',
    title: 'Videoya Yazı Ekle Online Ücretsiz — yükleme yok',
    description:
      'Videoya online ve ücretsiz yazı ekleyin: metni yazın, boyutu ve üst ya da alt konumu seçin, metni görüntüde olan bir MP4 alın; koyu kenarlı beyaz. Tarayıcıda, yükleme yok.',
    heading: 'Videoya',
    accent: 'yazı ekle',
    lede: 'Bir yazı girin, görüntüde belirsin. Video cihazınızda kalır.',
    blurb: 'Videoya üstte ya da altta, her zeminde okunan bir yazı.',
    featureList: [
      'Tüm video için tek yazı, 200 karaktere kadar',
      'Koyu kenarlı beyaz, her zeminde okunur',
      'Üç boyut, üst veya alt',
      'Her şey tarayıcıda: yükleme yok',
    ],
    faq: [
      {
        q: 'Videom yükleniyor mu?',
        a: 'Hayır. Tarayıcınız her kareyi çizer ve sonucu kodlar.',
      },
    ],
  },
  'voice-recorder': {
    searchPhrase: 'Online ses kaydedici',
    title: 'Online Ses Kaydedici Ücretsiz — kayıt olmadan MP3 ses kaydı',
    description:
      'Sesinizi online ve ücretsiz kaydedin: kayda basın, konuşun, durdurun; tarayıcı MP3 veya WAV kaydeder. Kayıt ve süre sınırı yok; hiçbir şey yüklenmez.',
    heading: 'Online ses',
    accent: 'kaydedici',
    lede: 'Kayda basın, konuşun ve MP3 alın. Ses bilgisayarınızdan çıkmaz.',
    blurb: 'Mikrofondan sesinizi kaydedin, MP3 veya WAV olarak saklayın.',
    featureList: [
      'MP3 (192 kbps) veya WAV',
      'Seviye göstergesi, kırpılınca kırmızı',
      'Ham ses: gürültü bastırma veya otomatik kazanç yok',
      'Kayıt yok, sınır yok, yükleme yok',
    ],
    faq: [
      {
        q: 'Kayıt bir yere yükleniyor mu?',
        a: 'Hayır. Tarayıcı mikrofonu kaydeder ve MP3’ü kendisi kodlar; dosya doğrudan indirilenlere gider.',
      },
      {
        q: 'Tarayıcı mikrofonu alamıyor.',
        a: 'Adres çubuğundaki kilit simgesine tıklayın ve bu site için mikrofona izin verin.',
      },
    ],
  },
  'webcam-recorder': {
    searchPhrase: 'Online webcam kaydedici',
    title: 'Online Webcam Video Kaydı Ücretsiz — yükleme ve filigran yok',
    description:
      'Webcam’den online ve ücretsiz video kaydedin: kamerayı açın, kayda basın, durdurun; tarayıcı videoyu sesle kaydeder (MP4 veya WebM). Kayıt, filigran ve süre sınırı yok; hiçbir şey yüklenmez.',
    heading: 'Online webcam',
    accent: 'kaydedici',
    lede: 'Kendinizi görün, kayda basın, dosyayı alın. Hiçbir şey bilgisayardan çıkmaz.',
    blurb: 'Webcam’den kendinizi sesli kaydedin ve videoyu saklayın.',
    featureList: [
      'Kamera ve mikrofon, 480p, 720p veya 1080p',
      'Safari ve yeni Chrome’da MP4, diğerlerinde WebM',
      'Aynalı önizleme; dosya aynasız kaydedilir',
      'Kayıt yok, filigran yok, yükleme yok',
    ],
    faq: [
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Tarayıcı kamerayı belleğe kaydeder ve dosyayı indirilenlere kaydeder.',
      },
    ],
  },
  'change-key': {
    searchPhrase: 'Şarkının tonunu değiştir online',
    title: 'Şarkının Tonunu Değiştir Online Ücretsiz — tempo aynı kalır',
    description:
      'Bir şarkının tonunu online ve ücretsiz değiştirin: tempoyu koruyarak 12 yarım sese kadar yükseltin veya alçaltın, MP3 ya da WAV kaydedin. Kendi aralığınızda söylemek için. Tarayıcıda, yükleme yok.',
    heading: 'Şarkının tonunu',
    accent: 'değiştir',
    lede: 'Yarım seslerle yukarı veya aşağı, tempo aynı. Şarkı cihazınızda kalır.',
    blurb: 'Bir şarkıyı tempoyu değiştirmeden yarım seslerle kaydırın.',
    featureList: [
      '−12 ile +12 yarım ses arası',
      'Tempo ve süre değişmez',
      'MP3 veya WAV, sayfada dinleyin',
      'Hiçbir şey yüklenmez',
    ],
    faq: [
      {
        q: 'Kaç yarım ses gerekir?',
        a: 'Her adım bir yarım ses: Do’dan Re’ye +2. Mevcut tonu Ton bulucu ile öğrenin (/tr/tools/key-finder/).',
      },
      {
        q: 'Dosya yükleniyor mu?',
        a: 'Hayır. Tarayıcınız şarkıyı kendisi çözer, kaydırır ve kodlar.',
      },
    ],
  },
  'add-logo-to-video': {
    searchPhrase: 'Videoya logo ekle online',
    title: 'Videoya Logo veya Filigran Ekle Online Ücretsiz — yükleme yok',
    description:
      'Videoya online ve ücretsiz logonuzu veya filigranınızı ekleyin: PNG (şeffaflık korunur), JPG ya da SVG, köşe, boyut ve opaklık seçin, MP4 alın. Tarayıcıda, yükleme yok.',
    heading: 'Videoya',
    accent: 'logo ekle',
    lede: 'Logonuz her karenin köşesinde. Video cihazınızda kalır.',
    blurb: 'Logonuzu veya filigranınızı videonun köşesine koyun.',
    featureList: [
      'Şeffaf PNG, JPG, WebP veya SVG',
      'Dört köşe veya orta',
      'Boyut ve opaklık ayarı',
      'Yükleme yok, bizim filigranımız yok',
    ],
    faq: [
      {
        q: 'Logonun arka planı görünür mü?',
        a: 'Şeffaf PNG veya SVG ise görünmez. JPG’de şeffaflık yoktur.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Tarayıcı logoyu her kareye çizer.',
      },
    ],
  },
  'sped-up-slowed-reverb': {
    searchPhrase: 'Sped up ve slowed + reverb şarkı online',
    title: 'Sped Up ve Slowed + Reverb Online Ücretsiz — şarkıyı hızlandır veya yavaşlat',
    description:
      'Bir şarkının sped up veya slowed + reverb versiyonunu online ve ücretsiz yapın: tek tık ön ayarlar, 0,5×–2× hız, yankı ve ses perdesini koruma seçeneği. MP3 veya WAV. Tarayıcıda, yükleme yok.',
    heading: 'Sped up ve',
    accent: 'slowed + reverb',
    lede: 'Bir şarkının TikTok versiyonları, kendi cihazınızda.',
    blurb: 'Bir şarkının sped up veya slowed + reverb versiyonu.',
    featureList: [
      'Ön ayarlar: sped up 1,25×, yankılı slowed 0,8×',
      '0,5× ile 2× arası her hız',
      'Plak gibi ya da perdeyi koruyarak',
      'MP3 veya WAV, yükleme yok',
    ],
    faq: [
      {
        q: 'Hızlı versiyon neden daha ince?',
        a: 'Sped up sesi budur: perde tempoyla yükselir. Yalnızca tempoyu değiştirmek için «Ses perdesini koru»yu işaretleyin.',
      },
      {
        q: 'Şarkı yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'remove-background-noise': {
    searchPhrase: 'Sesten arka plan gürültüsünü kaldır online',
    title: 'Ses ve Videodan Arka Plan Gürültüsünü Kaldır Online Ücretsiz — yükleme yok',
    description:
      'Bir ses kaydından veya videodan arka plan gürültüsünü online ve ücretsiz kaldırın: fan, uğultu, rüzgâr ve trafik, tarayıcıda çalışan ses için bir sinir ağı olan RNNoise ile konuşmadan temizlenir. Video görüntüsü korunur; hiçbir şey yüklenmez.',
    heading: 'Arka plan',
    accent: 'gürültüsünü kaldır',
    lede: 'Konuşmadaki gürültüyü temizleyin. Dosya cihazınızda kalır.',
    blurb: 'Konuşmadan fan uğultusunu, rüzgârı ve oda gürültüsünü kaldırın.',
    featureList: [
      'RNNoise (Xiph), ses için sinirsel gürültü bastırıcı',
      'Video ve kayıtlarla çalışır',
      'Güç ayarı',
      'Hiçbir şey yüklenmez',
    ],
    faq: [
      {
        q: 'Hangi gürültüyü kaldırır?',
        a: 'Sesin etrafındaki sabit gürültü: fan, klima, uğultu, rüzgâr, trafik. Müzik için değildir.',
      },
      {
        q: 'Dosyam yükleniyor mu?',
        a: 'Hayır. Ağ tarayıcıda WebAssembly ile çalışır.',
      },
    ],
  },
  'audio-to-video': {
    searchPhrase: 'Sesi videoya dönüştür online',
    title: 'Sesten Videoya Online Ücretsiz — YouTube için resimli MP3’ten MP4’e',
    description:
      'Sesi online ve ücretsiz videoya dönüştürün: MP3, M4A veya WAV ile bir kapak görseli, isteğe bağlı hareketli seviye çubuklarıyla YouTube, Shorts veya Reels için MP4 olur. Tarayıcıda, yükleme yok.',
    heading: 'Sesten',
    accent: 'videoya',
    lede: 'Bir şarkı, podcast veya sesli not, YouTube’a hazır.',
    blurb: 'YouTube için MP3’ten MP4’e: kapak, sesiniz ve onunla hareket eden çubuklar.',
    featureList: [
      'Bulanık kopyası üzerinde kapak veya koyu zemin',
      'Hareketli seviye çubukları (isteğe bağlı)',
      '16:9, 1:1 veya 9:16',
      'Hiçbir şey yüklenmez',
    ],
    faq: [
      {
        q: 'YouTube’a neden MP3 yüklenemiyor?',
        a: 'YouTube yalnızca video kabul eder. Bu, sesi resimli bir MP4’e sarar.',
      },
      {
        q: 'Dosyam yükleniyor mu?',
        a: 'Hayır. Videoyu tarayıcınız oluşturur.',
      },
    ],
  },
  'blur-background-video': {
    searchPhrase: 'Bulanık arka planlı dikey video',
    title: 'Videoyu Bulanık Arka Planla Dikey Yap Online Ücretsiz — kırpmadan 9:16',
    description:
      'Yatay bir videoyu Reels, TikTok ve Shorts için kırpmadan 9:16’ya (ya da 4:5, 1:1) çevirin: karenin tamamı ortada kalır, boşlukları bulanık bir kopyası doldurur. Online, ücretsiz, tarayıcıda; yükleme yok.',
    heading: 'Bulanık arka planlı',
    accent: 'dikey video',
    lede: 'Hiçbir şey kesilmez, siyah bant yok.',
    blurb: 'Yatay videoyu kırpmadan dikeye çevirin: kalanı bulanık arka plan doldurur.',
    featureList: [
      '9:16, 4:5, 1:1 veya 16:9',
      'Karenin tamamı ortada',
      'Bantlar bulanık kopyayla dolar',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Kırpmaktan farkı ne?',
        a: 'Kırpma kenarları keser. Bu her şeyi korur, boşluğu bulanıklıkla doldurur.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'video-filters': {
    searchPhrase: 'Video filtreleri online',
    title: 'Video Filtreleri Online Ücretsiz — karanlık videoyu aydınlat, siyah beyaz',
    description:
      'Bir videoya online ve ücretsiz filtre uygulayın: karanlık videoyu aydınlatın, siyah beyaz, canlı, sıcak, soğuk veya vintage yapın ya da canlı önizlemeyle parlaklık, kontrast, doygunluk ve sıcaklığı ayarlayın. Tarayıcıda, yükleme yok.',
    heading: 'Video',
    accent: 'filtreleri',
    lede: 'Kaydetmeden önce sonucu kendi klibinizde görün.',
    blurb: 'Karanlık videoyu aydınlatın, siyah beyaz, daha sıcak veya canlı yapın.',
    featureList: [
      'Ön ayarlar: aydınlat, siyah beyaz, canlı, sıcak, soğuk, vintage',
      'Parlaklık, kontrast, doygunluk, sıcaklık',
      'Canlı önizleme',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Çok karanlık bir videoyu nasıl aydınlatırım?',
        a: '«Aydınlat»a basın, yüzler görünene kadar parlaklığı artırın.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Filtreyi tarayıcınız uygular.',
      },
    ],
  },
  'split-screen-video': {
    searchPhrase: 'İki video tek ekranda online',
    title: 'Bölünmüş Ekran Video Online Ücretsiz — iki video yan yana, yükleme yok',
    description:
      'İki videoyu online ve ücretsiz tek karede birleştirin: yan yana (16:9) veya üst üste (Reels ve TikTok için 9:16), eşzamanlı, birinin ya da ikisinin sesiyle. Tarayıcıda, yükleme yok.',
    heading: 'Bölünmüş ekran',
    accent: 'video',
    lede: 'İki klip, tek kare, eşzamanlı.',
    blurb: 'İki videoyu yan yana veya üst üste, aynı anda oynatın.',
    featureList: [
      'Yan yana (1920x1080) veya üst üste (1080x1920)',
      'Her klip yarısını esnemeden doldurur',
      'İlkinin, ikincinin veya ikisinin sesi',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Süreleri farklıysa?',
        a: 'Sonuç kısa olanın süresi kadardır.',
      },
      {
        q: 'Videolar yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'tiktok-captions': {
    searchPhrase: 'TikTok tarzı altyazı',
    title: 'TikTok Tarzı Altyazı Online Ücretsiz — kelime kelime büyük altyazı',
    description:
      'Bir videoya TikTok ve Reels tarzı altyazıyı otomatik, online ve ücretsiz ekleyin: Whisper konuşmayı tarayıcıda dinler, karenin ortasına 1–4 kelimelik büyük kalın altyazılar gömer. Yükleme ve filigran yok.',
    heading: 'TikTok tarzı',
    accent: 'altyazı',
    lede: 'Konuşmadan büyük altyazıya tek adımda.',
    blurb: 'Konuşmadan, ortada birkaç kelimelik büyük kalın altyazılar.',
    featureList: [
      'Whisper ile kelime zamanlaması, 1–4 kelime',
      'Kenarlı kalın beyaz, ortada',
      '15 dilde konuşma, dil listeden seçilir',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Yanlış duyulan kelimeyi düzeltebilir miyim?',
        a: 'Burada hayır. Kontrol için Otomatik altyazı ile SRT yapın, düzeltin ve videoya gömün.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Her şey tarayıcıda çalışır.',
      },
    ],
  },
  'fade-video': {
    searchPhrase: 'Videoya belirme ve kararma online',
    title: 'Video Kararma Online Ücretsiz — siyahtan belirme ve siyaha kararma',
    description:
      'Bir videoya siyahtan belirme ve siyaha kararma geçişini online ve ücretsiz ekleyin, ses de birlikte azalır. Her uç için 0,5–3 saniye. Tarayıcıda, yükleme yok.',
    heading: 'Belirme ve kararma',
    accent: 'video',
    lede: 'Yumuşak bir başlangıç, temiz bir son.',
    blurb: 'Siyahtan belirme ve siyaha kararma, sesle birlikte.',
    featureList: [
      'Her uçta 0,5–3 s geçiş',
      'Ses görüntüyle birlikte azalır',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Ses de azalıyor mu?',
        a: 'Evet, aynı saniyelerde.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'resize-video': {
    searchPhrase: 'Video çözünürlüğünü online değiştir',
    title: 'Video Boyutlandırma Online Ücretsiz — 4K’dan 1080p, 720p, yükleme yok',
    description:
      'Bir videonun çözünürlüğünü online ve ücretsiz değiştirin: 4K’dan 1080p’ye, 1080p’den 720p, 480p veya 360p’ye, küçük bir videoyu 720p ya da 1080p’ye, oranı korunarak. Tarayıcıda, yükleme yok.',
    heading: 'Video',
    accent: 'boyutlandır',
    lede: 'Tek adımda daha düşük ya da daha yüksek çözünürlük.',
    blurb: 'Çözünürlüğü değiştirin: 4K’dan 1080p’ye, 1080p’den 720p’ye…',
    featureList: [
      '2160p’den 360p’ye',
      'Dikey veya yatay, oran korunur',
      'Küçük videoları 4 kata kadar büyütür: piksel artar, ayrıntı artmaz',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Küçük bir videonun çözünürlüğü artırılabilir mi?',
        a: 'Evet: 360p veya 480p’den 720p veya 1080p’ye, uzun kenarın dört katına kadar. Video daha büyük bir kareye ya da yükleme alt sınırına uyar ama daha net olmaz: piksel artar, ayrıntı artmaz.',
      },
      {
        q: 'Dikey videoda 720p ne demek?',
        a: '720x1280: uzun kenar seçilir.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'remove-silence-from-video': {
    searchPhrase: 'Videodaki sessizlikleri online kes',
    title: 'Videodan Sessizliği Kaldır Online Ücretsiz — otomatik jump cut',
    description:
      'Konuşmalı bir videodaki duraklamaları otomatik, online ve ücretsiz kesin: neyin sessizlik sayılacağını ve duraklama uzunluğunu seçin, daha akıcı bir MP4 alın. Tarayıcıda, yükleme yok.',
    heading: 'Sessizliği kaldır',
    accent: 'videodan',
    lede: 'Konuşmalı videolar için otomatik jump cut.',
    blurb: 'Konuşmalı videodaki duraklamaları kesin (jump cut).',
    featureList: [
      '-50 ile -30 dB arası eşik',
      '0,3–1,2 sn’den uzun duraklamalar kesilir',
      'Tıkırtısız birleşimler',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Kelimelerimi kesiyor.',
        a: 'Eşiği -45 veya -50 dB’ye düşürün.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Her şey tarayıcıda.',
      },
    ],
  },
  'boomerang-video': {
    searchPhrase: 'Videodan boomerang online',
    title: 'Boomerang Yap Online Ücretsiz — her videodan, yükleme yok',
    description:
      'Herhangi bir videodan online ve ücretsiz boomerang yapın: seçtiğiniz yerden 6 saniye ileri sonra geri, 1–5 kez, 1x–2x. Tarayıcıda, yükleme yok.',
    heading: 'Boomerang',
    accent: 'yap',
    lede: 'İleri, geri, yeniden.',
    blurb: 'Kısa bir klibi boomerang’a çevirin.',
    featureList: [
      'Duraksamadan ileri ve geri',
      '1–5 tekrar, 1x–2x',
      'Videonun istediğiniz 6 saniyesi',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Neden ses yok?',
        a: 'Ters ses gürültüdür; boomerang sessizdir.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır.',
      },
    ],
  },
  'video-progress-bar': {
    searchPhrase: 'Videoya ilerleme çubuğu online',
    title: 'Videoya İlerleme Çubuğu Ekle Online Ücretsiz — Shorts, Reels, TikTok için',
    description:
      'Bir videoya online ve ücretsiz ilerleme çubuğu ekleyin: üstte veya altta, video oynadıkça dolan ince bir çubuk, beş renk. Tarayıcıda, yükleme yok.',
    heading: 'İlerleme çubuğu',
    accent: 'video için',
    lede: 'Ne kadar kaldığını gösterin.',
    blurb: 'Kenarda, videoyla birlikte dolan ince bir çubuk.',
    featureList: [
      'Soldan sağa dolar',
      'Üst veya alt, beş renk',
      'Ses ve boyut korunur',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'cut-part-of-video': {
    searchPhrase: 'Videonun bir kısmını online sil',
    title: 'Videodan Bir Kısmı Sil Online Ücretsiz — ortasını kes, yükleme yok',
    description:
      'Bir videonun ortasından bir bölümü online ve ücretsiz kesin: izlerken başlangıç ve bitişi işaretleyin, öncesi ve sonrası birleşir. Tarayıcıda, yükleme yok.',
    heading: 'Bir kısmı sil',
    accent: 'videodan',
    lede: 'Fazlasını işaretleyin; gerisi birleşir.',
    blurb: 'Videonun ortasından bir bölümü çıkarın.',
    featureList: [
      'İzlerken başlangıç ve bitişi işaretleyin',
      'Kare hassasiyetinde birleşim',
      'Ses görüntüyle birlikte kesilir',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Kırpmadan farkı ne?',
        a: 'Kırpma bir parçayı tutar; bu bir parçayı atar, iki ucu tutar.',
      },
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır.',
      },
    ],
  },
  'video-collage': {
    searchPhrase: 'Video kolajı online',
    title: 'Video Kolaj Online Ücretsiz — tek karede 2–4 video, yükleme yok',
    description:
      'Online ve ücretsiz video kolajı yapın: tek 16:9 karede ızgara halinde, aynı anda oynayan iki ila dört klip, ilkinin sesiyle. Tarayıcıda, yükleme yok.',
    heading: 'Video',
    accent: 'kolajı',
    lede: 'Tek karede birkaç an.',
    blurb: 'Izgarada, aynı anda oynayan iki ila dört video.',
    featureList: [
      '1920x1080’de 2, 3 veya 4 klip',
      'Her klip hücresini esnemeden doldurur',
      'İlk klibin sesi',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Videolar yükleniyor mu?',
        a: 'Hayır. Tarayıcınız işler.',
      },
    ],
  },
  'normalize-audio': {
    searchPhrase: 'Sesi online normalleştir',
    title: 'Ses Normalleştirme Online Ücretsiz — bozulmadan daha yüksek, MP3 veya WAV',
    description:
      'Bir ses dosyasını online ve ücretsiz normalleştirin: standart yükseklik (-16 dB) veya bozulmadan en yüksek seviye, MP3 ya da WAV. Tarayıcıda, yükleme yok.',
    heading: 'Sesi',
    accent: 'normalleştir',
    lede: 'Her kayıt için tek seviye.',
    blurb: 'Kaydı standart yüksekliğe ya da bozulmadan en yükseğe getirin.',
    featureList: [
      '-16 dB RMS veya -1 dB tepe',
      'Asla bozulmaz',
      'MP3 veya WAV',
      'Yükleme yok',
    ],
    faq: [
      {
        q: 'Dosya yükleniyor mu?',
        a: 'Hayır.',
      },
    ],
  },
  'add-border-to-video': {
    searchPhrase: 'Videoya çerçeve online',
    title: 'Videoya Çerçeve Ekle Online Ücretsiz — beyaz veya renkli, yükleme yok',
    description:
      'Bir videoya online ve ücretsiz çerçeve ekleyin: beyaz, siyah veya renkli, ince, orta ya da kalın; dört yanda eşit, görüntü bozulmaz. Tarayıcıda, yükleme yok.',
    heading: 'Çerçeve ekle',
    accent: 'videoya',
    lede: 'Görüntünün çevresinde temiz bir çerçeve.',
    blurb: 'Videonun çevresinde eşit kalınlıkta renkli bir çerçeve, görüntü bozulmaz.',
    featureList: [
      'Altı renk, üç kalınlık',
      'Eşit çerçeve, görüntü bozulmaz',
      'Aynı boyut ve ses',
      'Yükleme ve filigran yok',
    ],
    faq: [
      {
        q: 'Video yükleniyor mu?',
        a: 'Hayır.',
      },
    ],
  },
  'auto-montage': {
    searchPhrase: 'Müziğin ritmine göre otomatik video montajı online',
    title: 'Müziğe göre otomatik video montajı online ücretsiz: klipler + şarkı, yükleme yok',
    description:
      'Ücretsiz online otomatik video editörü: 10 klibe kadar ve bir şarkı bırakın, en iyi anlar müziğin vuruşlarına göre kesilsin. Life2Film uygulamasıyla aynı motor, tarayıcınızda çalışır; hiçbir şey yüklenmez.',
    heading: 'Otomatik montaj',
    accent: 'ritme göre',
    lede: 'Klipleriniz ve bir şarkı. Motor her klibi izler, vuruşları bulur ve en iyi anları onların üzerine yerleştirir.',
    blurb: 'Girişte klipler ve şarkı, çıkışta ritme göre kesilmiş en iyi anlar. Life2Film motoru tarayıcınızda.',
    featureList: [
      '10 klibe kadar ve bir şarkı; 15 sn, 30 sn veya 1 dk',
      'Her klip kare kare puanlanır: netlik, pozlama, renk, kompozisyon',
      'Kesmeler, motorun şarkıda bulduğu vuruşlara düşer',
      'Kliplerinize göre 9:16 veya 16:9; yükleme yok, filigran yok',
    ],
    faq: [
      { q: 'Anları nasıl seçiyor?', a: 'Her klibi puanlar (netlik, pozlama, renk, kompozisyon, gürültü), en iyi bölümleri tutar ve şarkınızın vuruşlarına yerleştirir; iPhone’daki Life2Film uygulaması da aynısını yapar.' },
      { q: 'Videom bir yere yükleniyor mu?', a: 'Hayır. Motor bu sekmede çalışan WebAssembly’dir; klipler ve şarkı cihazınızdan çıkmaz.' },
      { q: 'Videoya müzik eklemekten farkı ne?', a: 'Müzik eklemek, zaten kurgulanmış bir videonun altına parça koyar. Burada kurgu kendiliğinden yapılır: motor hangi anların kalacağını ve her birinin nerede başlayacağını seçer, kesmeler müziği takip eder.' },
      { q: 'Daha uzun ya da 4K olabilir mi?', a: 'Tarayıcıda 720p’de bir dakikaya kadar. iPhone ve Mac için Life2Film uygulaması 4K, başlıklı ve fotoğraflı tam filmler yapar.' },
    ],
  },
  'holiday-video-maker': {
    searchPhrase: 'Fotoğraflardan müzikli yılbaşı videosu yapma, ücretsiz',
    title: 'Yılbaşı videosu yap: fotoğraf ve müzikle, ücretsiz online | yükleme yok',
    description:
      'Ücretsiz ve online yılbaşı videosu yapın: fotoğraf ve klip ekleyin, bir yılbaşı şarkısı ya da kendi şarkınızı seçin, tebriğinizi yazın ve müziğin ritmine göre kesilmiş bir MP4 indirin. Tarayıcınızda çalışır; hiçbir şey yüklenmez, filigran yok.',
    heading: 'Yılbaşı videosu',
    accent: 'fotoğraf ve müzikle',
    lede: 'Fotoğraflar ve klipler girer, müziğe göre kesilmiş bir yılbaşı tebriği çıkar. Dosyalarınız cihazınızda kalır.',
    blurb: 'Fotoğraf ve klipleri bir yılbaşı şarkısının ritmine göre kesilmiş tebrik videosuna çevirir, ilk karede sizin başlığınızla.',
    featureList: [
      'Fotoğraflar ve klipler bir arada, sizin belirlediğiniz sırayla',
      'Her kesme şarkının bir vuruşuna düşer',
      'Bizim kaydettiğimiz dört yılbaşı şarkısı, her yerde paylaşılabilir; ya da kendi şarkınız',
      'İlk karede başlığınız, sonda bir satır; yazarken önizleme',
      'Hikâyeler ve WhatsApp için 9:16, televizyon için 16:9 ya da 1:1',
      'Yükleme yok, filigran yok, kayıt yok',
    ],
    faq: [
      { q: 'Videoyu sizin müziğinizle Instagram, TikTok veya YouTube’a koyabilir miyim?', a: 'Evet. Jingle Bells, We Wish You a Merry Christmas, Deck the Halls ve Silent Night kamu malı melodilerdir; düzenlemeler ve kayıtlar bize ait, kendi sentezleyicilerimizle yapıldı ve CC0 ile yayınlıyoruz. Kaynak göstermek gerekmez, hiçbir platform hak iddia etmez. Kendi kütüphanenizden bir şarkı farklıdır: bir sosyal ağ onu susturabilir.' },
      { q: 'Video ne kadar uzun olur?', a: 'Fotoğraf veya klip başına yaklaşık 2,2 saniye; ilk kare başlığın altında iki kat, son kare kapanış satırının altında biraz daha uzun kalır: 10 fotoğraf yaklaşık 26 saniyelik bir video yapar. En fazla 30 kare; sınırı şarkı belirler, kısa bir şarkıya sığan ilk kareler girer.' },
      { q: 'Kesmeler nereye düşer?', a: 'Vuruşlara. Sayfa şarkının vuruşlarını Life2Film uygulamasıyla aynı motorla bulur ve her kesmeyi en yakın vuruşa taşır. Kendi şarkınız ilk yükselişinden (drop) başlar, böylece video girişte harcanmaz.' },
      { q: 'Videoda ne yazar?', a: 'Gelen yılla birlikte «Mutlu Yıllar», bütün sezon boyunca. İki satırı da istediğiniz gibi, istediğiniz dilde yeniden yazabilirsiniz.' },
      { q: 'Bir klipin hangi kısmı kullanılır?', a: 'Ortası; telefonla çekilen bir video orada genelde sabittir. Karesinden kısa bir klip tekrar eder. Klipler kendi sesleri olmadan, şarkının altında oynar.' },
      { q: 'Bir şey yükleniyor mu?', a: 'Hayır. Tarayıcınız fotoğrafları ve klipleri çözer, her kareyi çizer ve MP4’ü kodlar. Yalnızca bizim müzik dosyamız, onu seçtiğinizde bir kez indirilir.' },
    ],
  },
  'travel-map-video': {
    searchPhrase: 'Harita animasyonu yapma',
    title: 'Harita Animasyonu Yapma Ücretsiz | gezi rotası videosu, yükleme yok',
    description: 'Ücretsiz harita animasyonu yapma: şehirleri yaz ya da gezi fotoğraflarını bırak, rota haritada uçakla, şehir adlarıyla ve mesafeyle kendi kendine çizilsin. Reels ya da YouTube için MP4 kaydet. Üyelik yok, filigran yok.',
    heading: 'Harita animasyonu',
    accent: 'yapma',
    lede: 'Şehirleri yaz ya da gezinin fotoğraflarını bırak. Rota kendi kendine çizilir, videoyu kaydedersin.',
    blurb: 'Rotan haritada şehir şehir çizilir: uçak, şehir adları ve mesafe. MP4 olarak kaydedilir.',
    featureList: [
      'Bir şehir yaz ya da listenin tamamını yapıştır, en çok 15 yer',
      'Ya da fotoğrafları bırak: rota çekildikleri yer ve tarihten çıkar, her durakta bir fotoğraf görünür',
      'Uzun yolda uçak, kısa yolda çizgi ya da hepsinde aynısı',
      'Gece, gündüz ya da eski kâğıt harita',
      'Mesafe ekranda sayılır, kilometre ya da mil',
      'Reels ve Shorts için 9:16, YouTube için 16:9 ya da 1:1',
      'Paylaşması serbest üç parçamız ya da müziksiz',
      'Hiçbir şey yüklenmez, filigran ve üyelik yok',
    ],
    faq: [
      { q: 'Rotayı fotoğraflarımdan nasıl çıkarıyor?', a: 'Telefon kamerasıyla çekilen fotoğraf genellikle yerini ve saatini içinde taşır. Sayfa ikisini de tarayıcında okur, fotoğrafları sıralar ve bir sonraki 30 km’den uzaktaysa yeni durak açar. Her duraktan bir fotoğraf, noktanın üstünde görünür.' },
      { q: 'Fotoğraflarda yer bilgisi yok diyor. Neden?', a: 'WhatsApp, Instagram ve çoğu mesajlaşma uygulaması bunu siler. Android’in fotoğraf seçicisi de siler; iPhone’da Seçenekler’de Konum kapalıysa aynısı olur. Bilgisayara kopyalanan asıllarında bilgi durur. Ya da şehirleri yaz, birkaç saniye sürer.' },
      { q: 'Benim kasabam listede yok. Ne yapayım?', a: 'Harita 7342 şehir ve kasaba biliyor. En yakınını ekle ve listede adını değiştir: nokta orada kalır, etikette senin yazdığın görünür.' },
      { q: 'Çizgi gerçek yolları izliyor mu?', a: 'Hayır. Duraktan durağa bir eğri çizer; mesafe de kuş uçuşudur, yani arabayla gidilen yol daha uzundur. Kara yolu gezisinde geçtiğin şehirleri de ekle.' },
      { q: 'Filigran var mı, paylaşabilir miyim?', a: 'Filigran yok, istediğin yerde paylaşabilirsin. Harita verisi kamu malı olan Natural Earth’ten, müzik bizim ve kullanımı serbest.' },
      { q: 'Nerelere gittiğimi biri öğrenir mi?', a: 'Hayır. Harita ve şehir listesi, tarayıcının bir kez indirdiği iki dosyadır. Fotoğraflar, yazdığın şehirler ve video cihazında kalır.' },
    ],
  },
};
