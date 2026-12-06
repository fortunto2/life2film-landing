# Tester QA, three rounds (7 Dec 2026): fixes

Source: an outside tester's report (3 rounds, ~50 tools). Status per item.

- [x] Opus/Vorbis in MP4 → AAC: WASM AAC encoder where WebCodecs has none (`withAac` in encode.ts); converter re-encodes non-AAC/MP3 sound into MP4/MOV (`playableAudio`)
- [x] Compressor: never hand back a file larger than the source ("already compressed")
- [ ] Compressor: no cancel on a long run
- [ ] Editor / auto-montage / split-screen / collage / blur-fill upscale small sources (640x360 → 720p/1080p)
- [ ] Boomerang drops the sound silently
- [ ] Editor drops broken files silently
- [ ] Converter / trimmer keep the previous file's state after a broken or empty pick; "format.." double dot; empty-file message
- [ ] Silent buttons without a file: denoise, sped-up-slowed-reverb, auto-subtitles, remove-bg, cut-section
- [ ] First pick in the first 3-4 s after load lost; same file cannot be re-picked
- [ ] Border: stale «Choose the video.» while drawing
- [ ] Normalize: «-16 dB» → «-16 LUFS»
- [ ] RU compressor/trimmer half English
- [ ] /ru/blog/ 404 (and other localized 404s)
- [ ] Audio join: default transition 3 s while «none» listed first
- [ ] Scene detection: two tools disagree (3 vs 1)
- [ ] Whisper model: auto-subtitles and tiktok-captions don't share cache; stall at 72-83%
- [ ] Home: show the tools; tool counters disagree; photo/PDF tools in video catalog
