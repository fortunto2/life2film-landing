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
  {
    // 17 Dec 2026, Rustam: a seasonal sibling of add-music-to-video (the site's best GSC tool page). Autocomplete:
    // «add christmas music to video (online) free», «how to add christmas music to iphone video»; ru «новогодняя
    // музыка для видео без авторских прав», «наложить новогоднюю музыку на видео». Same component and engine as
    // add-music, with our own recordings in front of the file picker; the add-music page itself is unchanged.
    slug: 'add-christmas-music-to-video',
    group: 'audio',
    after: 'beat',
    name: 'Add Christmas Music to Video',
    appName: 'Add Christmas Music to Video',
    blurb: 'Jingle Bells, Silent Night and two more carols, recorded by us and free to post, under your video.',

    searchPhrase: 'Add Christmas Music to Video Online Free',
    title: 'Add Christmas Music to Video Online Free | carols you can post',
    description: 'Add Christmas music to a video online, free: Jingle Bells, We Wish You a Merry Christmas, Deck the Halls or Silent Night, our own recordings you can post anywhere, or your own song. In your browser, no upload.',
    heading: 'Add Christmas music',
    accent: 'to video',
    lede: 'Pick a carol, keep your video’s own sound under it if you like, save the MP4. The video stays on your device.',
    featureList: [
      'Four carols recorded by us, CC0: no credit, no copyright claim',
      'Or your own song, started at its first drop',
      'Keep the video’s own voices under the music at 30, 60 or 100%',
      'The picture is copied as it is, not re-encoded',
      'Fade-out of 0 to 4 seconds at the end',
      'Nothing uploaded, no watermark',
    ],
    faq: [
      {
        q: 'Will Instagram, TikTok or YouTube mute this music?',
        a: 'No. The four tracks are public-domain melodies (Jingle Bells, 1857; Silent Night, 1818; two traditional carols) in arrangements we wrote and recorded with our own synthesizers, released under CC0. There is no label and no Content ID claim behind them, and you owe no credit. A pop recording of the same carol is a different thing: that performance is copyrighted, and the platforms do match it.',
      },
      {
        q: 'How do I add Christmas music to an iPhone video?',
        a: 'Open this page in Safari on the iPhone, tap the box and choose the video from Photos, pick a carol and tap Add music. The MP4 lands in Downloads; from the Files app, Share → Save Video puts it back in Photos. Nothing is uploaded on the way.',
      },
      {
        q: 'How long are the tracks?',
        a: 'Jingle Bells 74 seconds at 120 BPM, We Wish You a Merry Christmas 59 s at 138 BPM, Deck the Halls 79 s at 112 BPM, Silent Night 62 s at 84 BPM. A longer video goes on with its own sound, or in silence, after the music ends.',
      },
      {
        q: 'Can I keep the people talking in my video?',
        a: 'Yes. Set «Video’s own sound» to 30% for voices under the music, 60% or 100% when the voices matter more. Where the music ends, the video’s own sound carries on alone.',
      },
      {
        q: 'Is the video uploaded?',
        a: 'No. Only our music file is downloaded to your browser; your video is read and written on your device.',
      },
    ],

    summary: 'Add Christmas music to a video in the browser: four public-domain carols recorded by us (CC0) or the user’s own song, picture copied without re-encoding, own sound kept under the music at 0-100%.',
    facts: [
      'Tracks: Jingle Bells 74 s / 120 BPM, We Wish You a Merry Christmas 59 s / 138 BPM, Deck the Halls 79 s / 112 BPM, Silent Night 62 s / 84 BPM; AAC 160 kb/s, -14 LUFS.',
      'Same engine as add-music-to-video: the picture is copied packet for packet, a user’s song is cued at its first drop.',
    ],
    agentJob: 'Putting a copyright-free Christmas track under a video, locally',
  },
  {
    // 17 Dec 2026, Rustam: the cheapest of the three holiday tools. Autocomplete: «add snow to video online
    // free», ru «добавить снег на видео онлайн», and «добавить снег на фото (онлайн)» searched even more,
    // so a photo goes in too and comes out as a short clip in the snow. A redraw.ts decoration.
    slug: 'add-snow-to-video',
    group: 'create',
    after: 'photos',
    name: 'Add Snow to Video',
    appName: 'Add Snow to Video',
    blurb: 'Falling snow over a video or a photo: light, steady or a blizzard, with a live preview.',

    searchPhrase: 'Add Snow to Video Online Free',
    title: 'Add Snow to Video Online Free | falling snow effect, no upload',
    description: 'Add snow to a video online for free: falling snowflakes, light to a blizzard, small or large, for the whole clip or its first seconds, previewed live. A photo becomes a snowy clip. In your browser, no upload.',
    heading: 'Add snow',
    accent: 'to video',
    lede: 'Falling snow over your clip or photo, previewed as it plays. The file stays on your device.',
    featureList: [
      'Light snow, steady snowfall or a blizzard',
      'Near flakes larger and faster than far ones, each swaying on its own',
      'For the whole video, the first 3 or 5 seconds, or starting at 2 seconds',
      'A photo becomes an 8-second clip in the snow',
      'The video keeps its size and sound',
      'Nothing uploaded, no watermark',
    ],
    faq: [
      {
        q: 'Does the preview show what I will get?',
        a: 'Yes. The preview draws the snow with the same function as the export, from the same seeded flakes, so the saved MP4 has the snow you watched. Change the amount, the flake size or the timing and the preview follows at once.',
      },
      {
        q: 'Can I add snow to a photo?',
        a: 'Yes. Drop a JPG, PNG or WebP (HEIC in Safari) and you get an 8-second MP4 of the photo with snow falling over it, the photo’s own shape kept, up to 1920 px on the long edge. Send it as a card, or put a carol under it with Add Christmas Music to Video.',
      },
      {
        q: 'How much snow is «Blizzard»?',
        a: 'Light is 110 flakes on a 1080x1920 frame, Steady 240, Blizzard 480; other sizes get the same density for their area. Snow that starts or stops comes in over 0.7 s, flake by flake, rather than appearing all at once.',
      },
      {
        q: 'Does it change the video’s quality or sound?',
        a: 'Every frame is redrawn with the snow on top and encoded again at high quality, at the video’s own size. The sound is copied over as it is.',
      },
      {
        q: 'Is the file uploaded?',
        a: 'No. Your browser draws the snow and encodes the MP4 on your device.',
      },
    ],

    summary: 'Falling snow over a video or photo in the browser: 110/240/480 flakes per 1080x1920 frame, three flake sizes, parallax and sway, whole clip or a time window, photo to an 8 s MP4.',
    facts: [
      'Flakes are a pure function of time (seeded), so the live preview and the export draw the same snow.',
      'Near flakes fall at up to 28% of the frame height a second, far ones at 9%; a snow window ramps in or out over 0.7 s.',
    ],
    agentJob: 'Adding a falling snow effect to a video or a photo, locally',
  },
];
