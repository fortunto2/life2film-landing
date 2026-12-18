# Tester QA, three rounds (7 Dec 2026): fixes

Source: an outside tester's report (3 rounds, ~50 tools). Status per item.

- [x] Opus/Vorbis in MP4 → AAC: WASM AAC encoder where WebCodecs has none (`withAac` in encode.ts); converter re-encodes non-AAC/MP3 sound into MP4/MOV (`playableAudio`)
- [x] Compressor: never hand back a file larger than the source ("already compressed")
- [ ] Compressor: no cancel on a long run
- [x] Editor / auto-montage / split-screen / collage / blur-fill upscale small sources (640x360 → 720p/1080p)
- [x] Boomerang drops the sound silently (by design; the saved line now says «no sound»)
- [x] Editor drops broken files silently
- [x] Converter / trimmer keep the previous file's state after a broken or empty pick; "format.." double dot; empty-file message
- [x] Silent buttons without a file: denoise, sped-up-slowed-reverb, auto-subtitles, remove-bg, cut-section
- [x] First pick in the first 3-4 s after load lost; same file cannot be re-picked
- [ ] Border: «Choose the video.» is the how-to step under the tool, not a status (not a bug?)
- [x] Normalize: it measures RMS, so «-16 dBFS», not LUFS
- [ ] RU compressor/trimmer half English
- [x] /ru/blog/ 404 (and other localized 404s)
- [-] Audio join: the closed select shows «3 s»; order none,1,3,5 is ascending. Left as is
- [ ] Scene detection: two tools disagree (3 vs 1)
- [x] Whisper: one `_timestamped` export per size for every speech tool (second tool 0.1 MB); fp16+q4f16 on GPUs with shader-f16 (base 110 MB, was 206)
- [ ] Home: show the tools; tool counters disagree; photo/PDF tools in video catalog
