# Life2Film iPhone promo, Apple-style (concept + pipeline)

Ask: Rustam, 7 Dec 2026. A ~30 s 9:16 promo of the iPhone app in the manner of Apple's product films:
real screens laid out in 3D, the calendar wheel unfolding, on the brand book. Goes into slide 01 of the
home concept later (`docs/home-film-brief.md`). Code: `video/promo-iphone/`.

Status: v1 rendered on the app's stills (`public/img/shot-0*.jpg`); the iPhone recordings replace them
once the phone gives frames (below).

## What makes a film read as Apple (5 techniques)

Reference films, to watch before changing the motion (titles as Apple publishes them on its YouTube
channel and newsroom; links are searches on Apple's channel, not checked one by one):

1. Introducing iOS 26 / Liquid Glass (WWDC25): layered glass UI, layers sliding over each other in depth.
   https://www.youtube.com/@Apple/search?query=iOS%2026
2. Introducing Apple Intelligence (WWDC24): device-less screens, one typed request, the answer appears.
   https://www.youtube.com/@Apple/search?query=Apple%20Intelligence
3. Introducing iOS 18 (WWDC24): Photos redesign, Memories made from a sentence ("a movie of…").
   https://www.youtube.com/@Apple/search?query=iOS%2018
4. Introducing Apple Vision Pro (2023): windows floating at depth, soft focus on what is not the subject.
   https://www.youtube.com/@Apple/search?query=Apple%20Vision%20Pro%20introducing
5. Shot on iPhone campaign: footage first, one line of type, the device only at the end.
   https://www.youtube.com/@Apple/search?query=Shot%20on%20iPhone
6. Tone, not technique: Anthropic's brand film, https://recent.design/i/jktxo7i-anthropic-brand-film
   (dark, typographic, film grain).

The techniques, and where each is in our film:

| Technique | What it means | In `index.html` |
|---|---|---|
| Device-less floating screens | The UI alone, rounded corners, a deep soft shadow; no phone body | `.screen` (radius 64, shadow 0 60 140) |
| Layer separation in depth | One surface splits into planes along Z; the camera sees the gaps | the 14 rings part into a cone (beat 2); screens stack back-left (beats 4-6) |
| Depth of field | Whatever is not the subject is blurred and dimmed | far rings blur by distance; stepped-back screens `blur(4px)` + 0.5-0.7 opacity |
| Slow eased camera | Long symmetric moves (2-3 s), soft landings, never a bounce | `power3.inOut` for moves, `power3.out` for arrivals; nothing elastic |
| Typographic beats | One short line per beat, large, centred, blur-in; then gone | `.line`, one per beat, 0.8 s blur-in |

## Stack: HTML + CSS 3D through HyperFrames

Why in one line: CSS `preserve-3d` gives real depth for flat things (rings, screens), the brand comes
straight from the kit's CSS and JSON, and HyperFrames renders frame by frame, deterministically, with no
GPU scene to set up. Proof: 5 s test 1080x1920, 150 frames in 33 s; the 30 s film in 48 s (5 workers).
Rejected: Blender (two headless renders once froze this 32 GB Mac, `ad-video` skill), three.js (would
redraw the rings and type ourselves for no gain: everything here is a plane).

Past 3D attempts: session search found the plan (Studio session 6 Dec: "Blender for 3D scenes", Rive as
the wheel's source) but no failed 3D wheel render; the Blender freeze above is the one recorded lesson.

## Storyboard (30 s, 8 beats)

| # | Time | Picture | Line |
|---|---|---|---|
| 1 | 0-4 | The wheel face-on, turning by `rings.json` (x2 speed, still seamless) | Your year, in rings. |
| 2 | 3.6-7.4 | Camera tilts 58°; the 14 rings part into a cone, far ones soft | (none) |
| 3 | 6.8-11 | The calendar screen rises out of the centre and stands up | Spin to a trip. |
| 4 | 10.6-15 | Calendar steps back-left; the gallery comes forward | Every clip from that week. |
| 5 | 14.6-19 | The montage screen; the request floats out as its own layer, typed | Say what you want. "Two minutes, keep the beach." |
| 6 | 18.8-23.4 | The player comes forward, slow push-in | Your film. On your iPhone. |
| 7 | 23-26.6 | A second request; the screen turns over to the new cut | Not quite? Ask again. "Shorter. More sunsets." |
| 8 | 26.4-30 | Screens fall back into the wheel, it closes flat; mark, LIFE2FILM, App Store, life2film.com | (end card) |

Silent for now (as the factory's masters); music is a later pass.

## Screen recordings from the iPhone

- The phone shows up to AVFoundation only after the QuickTime switch
  (`kCMIOHardwarePropertyAllowScreenCaptureDevices`); then it is a `.muxed` device of model "iOS Device".
  `video/promo-iphone/rec.swift` does that and records to `.mov`.
- 7 Dec: device found and authorised, but 0 frames (format 0x0): the phone was locked or asleep.
  Next try with the phone unlocked and the app open. Fallback that always works: iOS Control Centre
  screen recording, then AirDrop the files into `video/promo-iphone/rec/`.
- Shot list (5-10 s each): `wheel` (spin the wheel to a trip), `ask` (type "Two minutes, keep the beach"),
  `play` (the cut playing), `recut` (ask for a re-cut). One recording per beat 3, 5, 6, 7.

## Open

- [ ] Rustam: look at v1 (`video/promo-iphone/renders/promo-v1.mp4`, not in git) and say yes/no to the concept
- [ ] Rustam: unlock the phone with the app open, then `./rec rec/wheel.mov 8` (and the other three)
- [ ] Swap stills for the recordings; music; the 16:9 cut for the home slide
