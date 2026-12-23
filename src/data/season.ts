import type { Lang } from '../i18n';

/**
 * The year-end block on the home page (2026-12-22 site experiment): three doors to a film of the year.
 * It is built only up to SEASON_ENDS, the last day of the app's New Year days film, so the first deploy
 * after that date drops it; delete this file and its section in Landing.astro then.
 *
 * Why it exists: on 22 Dec Google had never seen /tools/holiday-video-maker/ (live since the 17th) nor
 * the New Year guides in en, es and pt; they sat in the sitemap and two clicks away from the home page.
 */
export const SEASON_ENDS = '2027-01-10';
export const inSeason = (now = new Date()): boolean => now.toISOString().slice(0, 10) <= SEASON_ENDS;

/** Three cards each. `recap` and `greeting` exist where the tool is translated; without `recap` the locale's seasonal guide takes its place (the tool's own page links the guide). */
interface Season {
  title: string;
  year: { t: string; d: string; cta: string };
  greeting?: { t: string; d: string; cta: string };
  recap?: { t: string; d: string; cta: string };
  guide?: { slug: 'new-year-video' | 'year-in-review-video'; t: string; d: string; cta: string };
}

export const SEASON: Partial<Record<Lang, Season>> = {
  en: {
    title: 'Your 2026 as a film, before midnight',
    year: { t: 'The whole year, on your iPhone', d: 'The app goes through the year’s clips, picks moments from every month and cuts them to music on the phone. The film of your year is free.', cta: 'Make my year film' },
    greeting: { t: 'A holiday greeting, in the browser', d: 'Photos and clips, a carol or your own song, your words on the first shot. It saves an MP4 and uploads nothing.', cta: 'Open the holiday video maker' },
    recap: { t: 'Your year recap, in the browser', d: 'Pick photos and clips from the year. They line up month by month, each month named, cut to music. It saves an MP4 and uploads nothing.', cta: 'Make a year recap video' },
  },
  ru: {
    title: 'Ваш 2026-й: фильм до боя курантов',
    year: { t: 'Весь год, на iPhone', d: 'Приложение само просмотрит ролики за год, возьмёт моменты из каждого месяца и смонтирует их под музыку прямо на телефоне. Фильм года бесплатный.', cta: 'Собрать фильм года' },
    greeting: { t: 'Поздравление, в браузере', d: 'Фото и ролики, новогодняя мелодия или своя песня, ваши слова на первом кадре. Сохраняется MP4, на сервер ничего не уходит.', cta: 'Сделать новогоднее видео' },
    recap: { t: 'Итоги года, в браузере', d: 'Выберите фото и ролики за год. Они встанут по месяцам, с подписью каждого, и порежутся под музыку. Сохраняется MP4, на сервер ничего не уходит.', cta: 'Сделать видео итогов года' },
  },
  es: {
    title: 'Tu 2026 hecho película, antes de las uvas',
    year: { t: 'Todo el año, en tu iPhone', d: 'La app revisa los clips del año, elige momentos de cada mes y los monta con música en el propio teléfono. La película de tu año es gratis.', cta: 'Hacer la película de mi año' },
    greeting: { t: 'Una felicitación, en el navegador', d: 'Fotos y clips, un villancico o tu canción, tus palabras en el primer plano. Guarda un MP4 y no sube nada.', cta: 'Hacer un video de Navidad' },
    recap: { t: 'El resumen de tu año, en el navegador', d: 'Elige fotos y clips del año. Se ordenan mes a mes, cada mes con su nombre, cortados con la música. Guarda un MP4 y no sube nada.', cta: 'Hacer el video resumen del año' },
  },
  pt: {
    title: 'O seu 2026 em filme, antes da virada',
    year: { t: 'O ano inteiro, no iPhone', d: 'O app passa pelos vídeos do ano, escolhe momentos de cada mês e monta tudo com música no próprio celular. O filme do seu ano é grátis.', cta: 'Fazer o filme do meu ano' },
    greeting: { t: 'Uma mensagem de festas, no navegador', d: 'Fotos e clipes, uma música natalina ou a sua, as suas palavras na primeira cena. Salva um MP4 e não envia nada.', cta: 'Fazer um vídeo de Natal' },
    recap: { t: 'A retrospectiva do seu ano, no navegador', d: 'Escolha fotos e clipes do ano. Eles entram mês a mês, cada mês com o nome na tela, cortados no ritmo da música. Salva um MP4 e não envia nada.', cta: 'Fazer o vídeo retrospectiva' },
  },
  tr: {
    title: '2026’nız bir film, gece yarısından önce',
    year: { t: 'Bütün yıl, iPhone’unuzda', d: 'Uygulama yılın videolarına bakar, her aydan anlar seçer ve telefonda müziğe göre kurgular. Yılınızın filmi ücretsiz.', cta: 'Yılımın filmini yap' },
    greeting: { t: 'Yılbaşı tebriği, tarayıcıda', d: 'Fotoğraflar ve klipler, bir yılbaşı şarkısı ya da kendi şarkınız, ilk karede sizin sözleriniz. MP4 kaydeder, hiçbir şey yüklemez.', cta: 'Yılbaşı videosu yap' },
    guide: { slug: 'new-year-video', t: 'Yılbaşı videosu: hangisi, ne zaman', d: 'Kutlamadan önce aileye yılın bir dakikası, 1 Ocak’tan sonra müzikli kutlama klibi.', cta: 'Yılbaşı rehberini oku' },
  },
  id: {
    title: 'Tahun 2026 Anda jadi film, sebelum tahun baru',
    year: { t: 'Setahun penuh, di iPhone', d: 'Aplikasi melihat klip setahun, memilih momen dari setiap bulan, dan memotongnya mengikuti musik langsung di ponsel. Film tahun Anda gratis.', cta: 'Buat film tahun saya' },
    guide: { slug: 'year-in-review-video', t: 'Video kaleidoskop akhir tahun', d: 'Dua menit dengan musik, kronik setahun secara berurutan, atau 15 detik untuk Reels: cara membuat ketiganya.', cta: 'Baca panduannya' },
  },
};
