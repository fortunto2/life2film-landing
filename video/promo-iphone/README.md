# promo-iphone: the Life2Film iPhone promo (9:16, 30 s), Apple-style 3D

Concept, storyboard and why: `docs/promo-apple-style.md`.

```sh
node build.mjs                                   # kit → assets/ (rings.json, brand.css, mark, font), stills, gsap
npx -y hyperframes@0.9.94 snapshot --at 2,9,17,29 # look first
npx -y hyperframes@0.9.94 render -q standard -o renders/promo.mp4   # 30 s ≈ 50 s on this Mac
```

- `wheel.js` draws the 14 rings from the kit's `rings.json` (each ring its own 3D layer); nothing retyped.
- `index.html` is the film: one paused GSAP timeline, beats numbered as in the storyboard.
- Screen recordings from the iPhone: `swiftc -O rec.swift -o rec && ./rec rec/wheel.mov 8` (phone on
  USB, unlocked, the app open). It switches on the iOS screen device as QuickTime does
  (`kCMIOHardwarePropertyAllowScreenCaptureDevices`); plain `ffmpeg -f avfoundation` never lists it.
  Then `ffmpeg -i rec/wheel.mov -an -c:v libx264 -crf 16 -vf scale=780:-2 rec/wheel.mp4`, and swap the
  beat's `<img>` for `<video class="clip" src="assets/screens/wheel.mp4" muted data-start=… data-duration=… data-track-index=…>`.

## Music

The promo plays «Выше и дальше» (Rustam's REAPER project, the 2015 Life2Film guitar theme) without voice:
render v11 with the voice tracks muted, then `music/cut.sh <render> assets/music-30s.wav` (bar times
from `soundtrack rpp import`, OpenSoundtrack, superduper-dsp branch `swarm/done/T30`). Checked: whisper
hears the lyrics on the same span of the full mix and no words on the cut.
