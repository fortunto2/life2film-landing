# Life2Film promo: the time machine (one idea from all the attempts)

7 Dec 2026. Rustam: "combine everything we thought before". The attempts, and what each brings:

| Attempt | Where | What it brings |
|---|---|---|
| LIFE.FILM promo, 2015 | YouTube HpqiNjCTVIU; `~/Movies/life2film-remake-out/lifefilm-2015-2026.mp4` | the line: "what if memories are a time machine?"; the guitar theme |
| calendar v2-v5 (Oct 2026) | `~/Movies/life2film-remake-out/calendar-v5.mp4` | the app's wheel with a photo in its centre; years 2017 / 2026 over it; "A time machine for your memories" |
| az5 (Dec 2026) | Telegram, 7 Dec 14:28 | she grows in 27 s with her eyes held at one point, cuts on the beat, the wheel flies through 2015-2020 on the drop, she ends in the centre of the wheel |
| rings, tunnel (this branch) | `video/promo-iphone/lab/` | the year rings from `rings.json`; the rings join into one film strip; falling through it back in time |
| «Выше и дальше» | `~/Music/1music/vyshe-i-dalshe` (REAPER v11, 68 BPM) | the 2015 theme grown into a song; the promo takes it without voice |

## The one idea

The rings of the wheel are the years. Fall into the wheel and it becomes a tunnel of film; the strip
plays each year's clips; at the end of the tunnel is the light, and in the light is one face whose eyes
stay at the centre while the years change on every beat. On the drop we arrive (the birthday), the
tunnel turns inside out back into the wheel, and the face is in the centre of the app's calendar.

## Beats (30 s; the music sets the clock: 68 BPM, a bar = 3.53 s, a beat = 0.88 s)

| Bars | Time | Picture | Music | Type |
|---|---|---|---|---|
| 1-2 | 0-7 | The wheel face-on; a ring grows on every picked note, 2026 → 2013 | the 2015 guitar alone | What if memories were a time machine? |
| 3 | 7-10.6 | The rings tilt, part into a cone, join into one film strip | the band comes in | |
| 4-6 | 10.6-21 | Fall through the tunnel; years fly back; clips play on the strip; in the light ahead, the face, eyes fixed, a year per beat | build | the year, counting back |
| 7 | 21-24.7 | The drop: the birthday. The light opens; the tunnel turns inside out into the wheel; the face in its centre | drop (chorus) | 14.03.2007 |
| 8 | 24.7-28.2 | Pull back: the wheel is the app's calendar on a floating iPhone screen | chorus | Your years, as a film. |
| — | 28.2-30 | Mark, LIFE2FILM, App Store | last chord | |

## Rules for the build

- Clock: the cut plan comes from the music's grid (`soundtrack rpp import` → grid.json), every cut on a
  downbeat or beat, as az5 did (14 of 15 on the beat).
- Faces: eyes at one point for the face sequence (az5's method); the strip's clips are the dated ones in
  `calendar-src/videos-hq`, and a year's clip sits on its own turn of the spiral.
- Family footage never goes into git: `build.mjs` copies it into gitignored `assets/`.
