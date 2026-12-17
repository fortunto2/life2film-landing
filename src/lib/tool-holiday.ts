/**
 * The holiday tools (17 Dec 2026, Rustam: Christmas on the 25th, the New Year on the 1st): greeting
 * video, Christmas music, snow. Kept apart from tool-text.ts so that file stays under 1000 lines.
 */
import type { Tool } from './tools';

export const HOLIDAY_TOOLS: Tool[] = [
  {
    // 17 Dec 2026, Rustam: a greeting video for Christmas and the New Year. Autocomplete: «christmas video
    // maker free», «christmas video maker online», «создать новогоднее видео поздравление онлайн бесплатно».
    // One tool for both holidays: the greeting changes with the locale and the date, not the page.
    slug: 'holiday-video-maker',
    group: 'create',
    after: 'photos',
    name: 'Christmas Video Maker',
    appName: 'Christmas and New Year Video Maker',
    blurb: 'Photos and clips into a greeting video cut to a Christmas song, with your title on the first shot.',

    searchPhrase: 'Christmas Video Maker Free Online',
    title: 'Christmas Video Maker Free Online | photos + music, no upload',
    description: 'Christmas video maker, free and online: add photos and clips, pick Jingle Bells or your own song, write a greeting, and get an MP4 cut to the music. Runs in your browser; nothing is uploaded, no watermark.',
    heading: 'Christmas',
    accent: 'video maker',
    lede: 'Photos and clips in, a greeting video cut to the music out. Your files stay on your device.',
    featureList: [
      'Photos and clips together, in the order you set',
      'Every cut on a beat of the song',
      'Four Christmas tracks of ours, free to post anywhere, or your own song',
      'Your title on the first shot, a line on the last, previewed as you type',
      '9:16 for Stories and WhatsApp, 16:9 for a TV, or 1:1',
      'Nothing uploaded, no watermark, no sign-up',
    ],
    faq: [
      {
        q: 'Can I post the video with your music on Instagram, TikTok or YouTube?',
        a: 'Yes. Jingle Bells, We Wish You a Merry Christmas, Deck the Halls and Silent Night are public-domain melodies; the arrangements and recordings are our own, made with our own synthesizers, and we release them under CC0. No credit is needed and no platform will claim them. A song from your own library is different: a social network may mute it.',
      },
      {
        q: 'How long is the video?',
        a: 'About 2.2 seconds a photo or clip, the first shot twice as long under the title, the last one longer under the end line: 10 photos make a film of about 26 seconds. Up to 30 shots; the song sets the ceiling, so a short song keeps the first ones that fit.',
      },
      {
        q: 'Where do the cuts go?',
        a: 'On the beats. The page finds the beats of the song with the same engine as the Life2Film app and moves every cut to the beat nearest its place. Your own song starts at its first drop, so the video does not spend itself on the intro.',
      },
      {
        q: 'What does it say on the video?',
        a: 'Merry Christmas until 26 December and Happy New Year with the coming year after that; the Russian page says С Новым годом all season. Both lines are yours to rewrite, in any language.',
      },
      {
        q: 'Which part of a clip is used?',
        a: 'The middle, where a phone video is usually steady. A clip shorter than its shot loops. The clips play without their own sound, under the song.',
      },
      {
        q: 'Is anything uploaded?',
        a: 'No. Your browser decodes the photos and clips, draws each frame and encodes the MP4. Only our music file is downloaded, once, when you make the video with it.',
      },
    ],

    summary: 'Christmas and New Year greeting video in the browser: photos and clips cut on the beats of a song (4 public-domain carols recorded by us, CC0, or your own), title on the first shot, MP4 at 1080p, 30 fps.',
    facts: [
      'About 2.2 s per shot, the title shot 4.4 s; up to 30 shots; every cut snapped to the nearest detected beat.',
      'Built-in tracks: Jingle Bells (120 BPM, 74 s), We Wish You a Merry Christmas (138 BPM, 59 s), Deck the Halls (112 BPM, 79 s), Silent Night (84 BPM, 62 s); our recordings of public-domain melodies, CC0.',
    ],
    agentJob: 'Making a holiday greeting video from photos, clips and a song, locally',
  },
];
