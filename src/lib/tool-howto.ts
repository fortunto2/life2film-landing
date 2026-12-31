/**
 * How-tos under the English tool pages, above the questions: the steps on the page, then short
 * sections answering what people ask next. Added 4 Dec 2026 to the pages sitting at positions 9-11
 * in Search Console (video to frames 494 impressions at 9.1, add music 123 at 9.5, boomerang maker
 * 97 at 9.4, background noise removal 76 at 11) and the two growing fastest (border, fade).
 * Kept apart from the registry files so each stays under 1000 lines.
 *
 * HTML is allowed for internal links (written here, never user input; check-links verifies them).
 */
export interface HowTo {
  heading: string;
  steps: string[];
  sections?: { h: string; p: string }[];
}

export const HOWTO: Record<string, HowTo> = {
  'video-to-frames': {
    heading: "How to convert a video to frames",
    steps: [
      "Drop the video on the box above, or click it and choose the file. MP4, MOV and WebM open in any recent browser, and the file is read by your browser, not uploaded.",
      "Choose how often to take a frame: 10, 5 or 2 per second for movement, one a second for an overview, or one every 2, 5, 10 or 30 seconds for a long recording.",
      "Pick JPG or PNG and a size: the original resolution, or 1920, 1280 or 640 px wide when the frames are going on a web page or a slide.",
      "The frames start to appear as soon as the video opens, one a second. Change a setting and they are taken again. Then download every frame in one ZIP, or save single frames from the grid.",
    ],
    sections: [
      { h: "Which interval to pick", p: "A phone records 30 frames a second, so neighbouring frames are nearly identical. For a cover or a thumbnail, take one a second and choose the best. To study a movement (a golf swing, a jump, a dance step), take 10 per second from a short clip. For a lecture or a screen recording, one every 10 or 30 seconds gives a contact sheet that fits in the 600-frame limit." },
      { h: "Pieces of video instead of pictures", p: "If you want the video cut into clips rather than stills, the <a href=\"/tools/video-splitter/\">video splitter</a> cuts it into equal parts or at its shot changes, and <a href=\"/tools/scene-detector/\">scene detection</a> lists every cut with a still of each. For a short moving picture to send in a chat, <a href=\"/tools/video-to-gif/\">make a GIF</a>." },
    ],
  },
  'add-music-to-video': {
    heading: "How to add music to a video",
    steps: [
      "Choose the video. The picture is copied as it is, so a 4K clip stays 4K and the job is quick.",
      "Choose the music: an MP3, M4A, WAV or OGG file, or another video whose sound you want to use.",
      "Set where the song starts, in seconds, to skip a slow intro, and pick a fade-out of 0, 1, 2 or 4 seconds.",
      "Press Add music. The song is cut to the video's length and the MP4 is saved to your device.",
    ],
    sections: [
      { h: "Where to get music you can use", p: "A song from your own library is fine for a video you keep or send to friends. For anything posted publicly, Instagram and TikTok mute or block tracks they recognise, so either add the song inside their apps from their sound library, or use royalty-free music: the YouTube Audio Library (in YouTube Studio) is free to download, and Pixabay Music lets you use its tracks without credit." },
      { h: "Getting the timing right", p: "Most songs take 10 to 20 seconds to get going, so starting the music at the chorus often works better than at zero. If the song is longer than you need, <a href=\"/tools/audio-cutter/\">cut the audio</a> first; if it is quieter than your other videos, <a href=\"/tools/normalize-audio/\">normalize it</a>. To start the picture softly too, <a href=\"/tools/fade-video/\">add a fade in</a>. Want to know the tempo for cutting on the beat? <a href=\"/tools/bpm-detector/\">Find the song's BPM</a>." },
    ],
  },
  'remove-background-noise': {
    heading: "How to remove background noise from audio or video",
    steps: [
      "Choose the file: a voice memo, a podcast take, a call recording or a video with someone speaking.",
      "Leave the strength at 100% for loud noise (fan, wind, traffic). For a quiet room, try 60 to 80% so the voice keeps some of its air.",
      "Press Remove noise, compare before and after (audio files get two players), and save.",
    ],
    sections: [
      { h: "What it fixes and what it cannot", p: "RNNoise is a small neural network from Xiph trained on speech mixed with everyday noise. It is good at steady and semi-steady sounds: air conditioning, computer fans, mains hum, hiss, road noise, wind on a phone microphone, keyboard clatter. It cannot undo clipping (distortion from recording too loud), and it is not for music: on a song it thins out the instruments." },
      { h: "After cleaning", p: "Cleaned speech often sounds quieter, so <a href=\"/tools/normalize-audio/\">normalize the loudness</a> next. In a talking-head video, <a href=\"/tools/remove-silence-from-video/\">cut out the pauses</a>, and if it needs captions, <a href=\"/tools/auto-subtitles/\">auto subtitles</a> transcribe clean audio more accurately. Recording again? The <a href=\"/tools/voice-recorder/\">voice recorder</a> on this site saves straight from the browser." },
    ],
  },
  'fade-video': {
    heading: "How to fade a video in and out",
    steps: [
      "Choose the video.",
      "Set the fade in and the fade out separately: none, 0.5, 1, 2 or 3 seconds.",
      "Press Add fades and save the MP4. The sound fades over the same seconds as the picture.",
    ],
    sections: [
      { h: "How long a fade should be", p: "One second in and two out are the defaults and suit most clips. A long or emotional video (a wedding, a trip, a memorial) ends better on 3 seconds. A Reel or a TikTok is different: people decide in the first second, so skip the fade in and keep only the fade out." },
      { h: "Fading the music too", p: "The fade here applies to the video's own sound. To put a song under the video with its own fade-out, use <a href=\"/tools/add-music-to-video/\">Add Music to Video</a> first, then fade the picture here. For a sound that is too quiet overall, <a href=\"/tools/video-volume-booster/\">boost the volume</a>." },
    ],
  },
  'boomerang-video': {
    heading: "How to make a boomerang from a video",
    steps: [
      "Choose a clip with movement in it: a jump, a toast, hair in the wind, a wave hitting rocks. Set where the moment starts; the 6 seconds from there are used.",
      "Set the loops (1 to 5) and the speed: 1x, 1.5x or 2x. 1.5x is the default and looks like most boomerangs people know.",
      "Press Make a boomerang and save the MP4. It plays forward, then backward, with no pause at the turn.",
    ],
    sections: [
      { h: "Turning a video you already have into a boomerang", p: "Instagram's Boomerang only works when you shoot inside the app. A video already on your phone or computer has to go through something like this page. If the good moment is in the middle of the clip, set the start field to it; for a moment longer than 6 seconds, <a href=\"/tools/video-trimmer/\">trim it out first</a>. Short movement works best: one or two seconds of motion played forward and back reads as a boomerang, six seconds reads as a rewind." },
      { h: "Similar effects", p: "<a href=\"/tools/reverse-video/\">Reverse Video</a> plays the clip backward once. <a href=\"/tools/loop-video/\">Loop Video</a> repeats it forward without the turn. <a href=\"/tools/video-to-gif/\">Video to GIF</a> fits a chat or a web page better than Stories. A boomerang is silent; to put a song under it, <a href=\"/tools/add-music-to-video/\">add music</a> afterwards." },
    ],
  },
  'add-border-to-video': {
    heading: "How to add a border to a video",
    steps: [
      "Choose the video.",
      "Pick a colour and a thickness. White and thin is the classic look; black suits dark footage.",
      "Press Add border and save the MP4. Size and sound stay the same as the original.",
    ],
    sections: [
      { h: "A border, or bars around the video?", p: "A border keeps the video's size and puts a frame inside it. If what you need is to fit a horizontal video into a vertical 9:16 post, that is a different job: <a href=\"/tools/resize-video/\">resize the video</a> to the new shape, or <a href=\"/tools/blur-background-video/\">fill the bars with a blurred copy</a> of the picture." },
      { h: "Finishing the look", p: "A thin white border makes a video read like a print, which is why it is common on feed posts. Add <a href=\"/tools/add-text-to-video/\">a caption or title</a>, <a href=\"/tools/add-logo-to-video/\">your logo</a>, or <a href=\"/tools/fade-video/\">a fade at both ends</a> after the border." },
    ],
  },
  'video-speed': {
    heading: "How to speed up or slow down a video",
    steps: [
      "Choose the video. MP4, MOV and WebM open in any recent browser; the file is read by your browser, not uploaded.",
      "Pick the speed: 1.25x to 8x to speed it up, 0.75x to 0.25x for slow motion.",
      "Keep the sound (it plays faster or slower with the picture, its pitch moving like a tape) or drop it, then save the MP4.",
    ],
    sections: [
      { h: "Speed-up or a real timelapse?", p: "8x turns a minute into 7.5 seconds, which is right for a walk, a cooking clip or a drive. A sunset, clouds, a city at night or the stars need hours squeezed into seconds, and a phone video of that is huge and grainy in the dark. A timelapse app shoots one photo every few seconds instead: <a href=\"https://analytics.superduperai.co/go/starlapse/xp-l2f-video-speed\" data-sda-placement=\"xp-l2f-video-speed\">Starlapse</a> is our free iPhone app for that, and it makes star trails too." },
      { h: "After changing the speed", p: "A sped-up clip with its sound dropped is a good base for music: <a href=\"/tools/add-music-to-video/\">add a song</a> under it. To play the moment forward and back, <a href=\"/tools/boomerang-video/\">make a boomerang</a>; to play it backward once, <a href=\"/tools/reverse-video/\">reverse it</a>." },
    ],
  },
  'holiday-video-maker': {
    heading: "How to make a Christmas video from photos",
    steps: [
      "Drop your photos and clips on the box, or choose them. JPG, PNG, HEIC and phone videos all go in together; nothing is uploaded.",
      "Put them in order: the arrows under each one move it, the cross removes it. The first one carries the title, so make it a good one.",
      "Check the title and the end line in the preview. It says Merry Christmas until 26 December and Happy New Year after; write anything you like instead.",
      "Pick a track: Jingle Bells, We Wish You a Merry Christmas, Deck the Halls or Silent Night, or My own song. Then press Make the video and save the MP4.",
    ],
    sections: [
      { h: "Music you can post", p: "The four tracks are our own recordings of public-domain melodies, released under CC0, so Instagram, TikTok and YouTube have nothing to claim and you owe no credit. A pop song from your library is fine for WhatsApp or a TV at the party; on a public post the network may mute it. To put one of them under a video you already have, use <a href=\"/tools/add-christmas-music-to-video/\">Add Christmas Music to Video</a>." },
      { h: "A greeting, or the film of the day", p: "A greeting goes out before the 25th: the year in a minute, January to December, the people in it more than the views. Our <a href=\"/guides/christmas-greeting-video/\">guide to the Christmas greeting video</a> has the rules that make it watchable, and how the Life2Film app cuts it from the whole camera roll. The film of the day itself is cut after, from the clips of the 24th and 25th: <a href=\"/tools/auto-montage/\">auto montage</a> picks their best moments and cuts them to the beat." },
    ],
  },
  'photo-dump-video-maker': {
    heading: "How to make a photo dump video",
    steps: [
      "Select a month in your gallery, or just the last few hundred pictures, and drop them on the box. Photos and clips go in together.",
      "The page keeps the month most of them come from and puts it in order. Untick the box to keep everything.",
      "Remove what nobody needs to see with the cross. Rewrite the title or clear it.",
      "Pick a track or your own song, press Make the video and save the MP4.",
    ],
    sections: [
      { h: "What makes a good dump", p: "The pictures you would not post alone. One good portrait, then a receipt, a dog, somebody's shoes, the view from a bad seat. Leave the blur in and take out the near-duplicates: five of the same sunset stop the film." },
      { h: "Every month, then the year", p: "Do it on the last day of each month while you still remember it. In December the twelve months become one film: the <a href=\"/tools/year-recap-video-maker/\">year recap video maker</a> gives each of them an equal share. For a trip there is the <a href=\"/tools/travel-video-maker/\">travel video maker</a>, with its days on screen." },
    ],
  },
  'one-second-a-day-video-maker': {
    heading: "How to make a one second a day video",
    steps: [
      "Film something every day with your phone's camera. Three or four seconds is enough, and hold the phone the same way each time.",
      "Drop the month, or the whole year, on the box. The page reads the date of each file, puts the days in order and keeps one shot from each.",
      "Look down the strip: every tile carries its date. The cross removes one, the arrows move the files that had no date.",
      "Keep the clips' own sound or pick a song, press Make the video and save the MP4.",
    ],
    sections: [
      { h: "What to film when nothing happens", p: "The kettle, the bus stop, the same window in January and in June, whoever sits across the table. The dull days are what you will look for later. For the months themselves, one name on screen each, there is the <a href=\"/tools/year-recap-video-maker/\">year recap video maker</a>." },
      { h: "When another tool fits better", p: "A trip, with Day 1 and Day 2 on screen: the <a href=\"/tools/travel-video-maker/\">travel video maker</a>. One long clip, and you want its best moments: <a href=\"/tools/auto-montage/\">auto montage</a>." },
    ],
  },
  'year-recap-video-maker': {
    heading: "How to make a year recap video",
    steps: [
      "Tap a look: A random day, Wall of the year and 2026 → 2027 are about 15 seconds each, Month by month is the longer film.",
      "Pick a few photos and clips you like from each month, and drop them all on the box together. The page reads the date of each file and puts the year in order.",
      "Look down the strip: remove the doubles, and use the arrows to place the files that had no date.",
      "Write your own first line: it is what people read before they decide to keep watching. The year comes from your files. Keep the month names on or switch them off.",
      "Pick a track or My own song, press Make the video and save the MP4.",
    ],
    sections: [
      { h: "What makes a year watchable", p: "People before views, one ordinary day for every holiday, and something from the dull months: February is what makes July look like July. More of it in our <a href=\"/blog/year-in-review-video-ideas/\">year in review video ideas</a>." },
      { h: "When another tool fits better", p: "Only one trip: the <a href=\"/tools/travel-video-maker/\">travel video maker</a> captions its days. A second from every day, with its date: the <a href=\"/tools/one-second-a-day-video-maker/\">one second a day video maker</a>. A greeting with a carol for the family: the <a href=\"/tools/holiday-video-maker/\">Christmas video maker</a>." },
    ],
  },
  'travel-map-video': {
    heading: "How to make a travel map video",
    steps: [
      "Type the first city and press Enter, then the next. Or paste the whole trip at once: Istanbul, Rome, Lisbon.",
      "Or drop the originals of the trip's photos from your computer. Their places and dates make the route, and each stop shows one picture.",
      "Fix the order with the arrows and rename a stop if you like: «Grandma's» reads better than the name of the town.",
      "Write the title, pick the map, the shape and the music, and press Save the video.",
    ],
    sections: [
      { h: "Where the map goes in a trip video", p: "First, or between two places, for three or four seconds: it answers «where is this?» before anyone asks. The rest is people and places. The <a href=\"/tools/travel-video-maker/\">travel video maker</a> cuts your photos and clips to music with «Day 1» and «Day 2» on screen, and <a href=\"/tools/merge-videos/\">merge videos</a> puts the map in front of it." },
      { h: "One trip, or the whole year", p: "Every city you slept in this year, January first, makes a short film of its own for New Year's Eve. For the photos behind it there is the <a href=\"/tools/year-recap-video-maker/\">year recap video maker</a>." },
    ],
  },
  'travel-video-maker': {
    heading: "How to make a travel video from photos and clips",
    steps: [
      "Drop everything from the trip on the box: photos and phone videos together, in any order. The page reads the date of each file and lines them up.",
      "Look down the strip. Remove what you would skip in an album, and use the arrows to place the files that had no date.",
      "Check the title and the end line in the preview: it names the month of the trip, and you can write the place instead. Keep «Day 1», «Day 2» on or switch them off.",
      "Pick Open Road, Coastline or Last Train Home, or My own song. Press Make the video and save the MP4.",
    ],
    sections: [
      { h: "What to keep from a week away", p: "Arrivals, one meal, one window of a bus or a train, and the people you went with. Views are easy to find later; the faces are not. Our post on <a href=\"/blog/travel-recap-video-app/\">what a travel recap needs</a> goes through it shot by shot." },
      { h: "When another tool fits better", p: "The route itself, drawn on a map with a plane: the <a href=\"/tools/travel-map-video/\">travel map video maker</a>. One long video from the trip, and you want its best moments: <a href=\"/tools/auto-montage/\">auto montage</a> finds them. Photos only, with soft crossfades and a fixed time for each: <a href=\"/tools/photos-to-video/\">photos to video</a>." },
    ],
  },
  'add-christmas-music-to-video': {
    heading: "How to add Christmas music to a video",
    steps: [
      "Choose the video: a clip from the party, the tree, the kids opening presents. MP4, MOV and WebM from a phone all work.",
      "Pick a carol: Jingle Bells, We Wish You a Merry Christmas, Deck the Halls or Silent Night. Or pick My own song and choose a file.",
      "Keep the video's own sound at 30% if people talk in it, set the fade-out, and press Add music. The MP4 is saved to your device.",
    ],
    sections: [
      { h: "Why these tracks are safe to post", p: "A carol's melody is free, but most recordings of it are not: a label owns the performance, and Instagram, TikTok and YouTube match it and mute or claim the video. Ours are arranged and recorded by us, with our own synthesizers and no samples, and released under CC0. The <a href=\"/audio/christmas/SOURCES.md\">source list</a> names each melody and its year." },
      { h: "From one clip to a greeting", p: "For a greeting made of several photos and clips, cut to the beat of the same carols with a title on the first shot, use the <a href=\"/tools/holiday-video-maker/\">Christmas video maker</a>. Our <a href=\"/guides/christmas-greeting-video/\">guide to the Christmas greeting video</a> covers what to put in it." },
    ],
  },
  'add-snow-to-video': {
    heading: "How to add snow to a video",
    steps: [
      "Drop a video or a photo on the box. The preview starts at once, with snow falling over it.",
      "Set the snow: Light, Steady or Blizzard; small, medium or large flakes; for the whole video, its first 3 or 5 seconds, or starting at 2 seconds.",
      "Press Add snow and save the MP4. A video keeps its size and sound; a photo becomes an 8-second clip.",
    ],
    sections: [
      { h: "Snow that looks like snow", p: "Real snow is mostly small far flakes with a few big close ones drifting faster, and no two fall in step. The flakes here are drawn that way: size, speed and brightness follow the flake's depth, and each sways on its own phase. Large flakes over a dark street or a window at night read best; on a bright white sky, pick Large and Blizzard so the flakes still show." },
      { h: "Making a winter card", p: "A snowy photo or clip is half a Christmas card. Put a carol under it with <a href=\"/tools/add-christmas-music-to-video/\">Add Christmas Music to Video</a>, or join several photos and clips into a greeting cut to the music with the <a href=\"/tools/holiday-video-maker/\">Christmas video maker</a>." },
    ],
  },
};
