# Night run 6 Dec 2026: tool films on the site

Rustam: «размести все ролики как есть, как проверишь их сам глазами… в правую колонку (1/4), tool 3/4,
ниже баннер приложения в правую колонку, колонки расширить на десктопе».

- [ ] Batch 2 finishes (45), proof + frames for each
- [ ] Rerun the queue (labels, inputs, hear, focus changed after batch start)
- [ ] Look at every rerun film by eye; a film that lies on screen is not placed
- [ ] `factory.py site`: copy each passing 9:16 draft to `public/video/tools/<slug>-916.mp4` + poster
- [ ] ToolPage: right aside (1/4) = vertical film + app card; tool 3/4; wider desktop container
      (peer seedance-prompt-tool-f8 owns ToolPage: asked it to commit first)
- [ ] Mobile: aside goes under the tool; film lazy (preload=none, poster)
- [ ] Build, check:links, walk 3 tool pages in Chrome (desktop + mobile)
- [ ] Merge to main, deploy, check prod
- [ ] Commit generated files (briefs, products, creatives, films.json)

Not placed (need taste): see the report at the end of the run.

## Voice (Rustam 6 Dec, 02:00): Cartesia for every film, then every site language
- Engine refuses a paid take from an agent: `video/factory/voice.sh` collects every paid line; Rustam runs
  it once (`! bash video/factory/voice.sh`, needs CARTESIA_API_KEY), then `factory.py draft` all + `site`.
- Languages (en, ru, es, pt, id, tr, ar): a film per language, not a switched audio track. The film has
  English words on screen (headings, labels, captions), so a Russian voice over them would not match;
  and `audioTracks` plays in Safari only. Page picks `<slug>-916-<lang>.mp4`, falls back to en.
  Needs: lines + on-screen text translated per draft row, the voice's `lang` per film (Cartesia sonic is
  multilingual, one voice id), `site` writes per-language files. After the English set is live.

## State 6 Dec 2026, 03:00
- [x] 44 films live in the right column (all but video-splitter: its «6 Shorts» is not measured), Cartesia voice
- [x] Feed behaviour: muted autoplay in view, tap = sound, corner = pause; app card = tabs iPhone | Mac
- [x] YouTube: `video/factory/youtube-queue.sh` (44 private uploads, 5 a day), descriptions in `video/factory/youtube/`
- [ ] Rustam picks the channel (Rust Starman default, or `YT_ACCOUNT=sds`) and runs the queue
- [ ] Loop: read `video_played` / `video_sound_on` per `tool-<slug>-short` and app clicks per `tool-<slug>` a week after 6 Dec
- [ ] Per-language films; video-splitter measured; video-filters (curves), key-finder (two songs) stronger
- 6 Dec 03:30: 5 test Shorts on Rust Starman, private (YxXKSyQtzks vE4D-p5hSMA 0pXGPJ0emDk 1BLu33tewx0 f6dVFS7qCk0).
  Rustam: no more uploads to this channel, he will make other channels. Queue paused at 6.

## Languages (6 Dec 2026, 06:20)
- [x] ru 41 live (redo after the batch: blur-background-video, burn-subtitles, tiktok-captions, sped-up-slowed-reverb: headings shortened)
- [x] es 41 live (add-logo-to-video-es failed on a page load: redo)
- [x] pt 42 live
- [x] tr 42 live
- [x] id 41 live (remove-background-noise-id failed on a page load: redo)
- [x] ar 42 live (`video/factory/logs/l10n-<lang>.log`), then `l10n.py site <lang>`, build, deploy
- [x] Redo done 6 Dec 08:15: ru blur-background-video burn-subtitles tiktok-captions sped-up-slowed-reverb, es add-logo-to-video, id remove-background-noise. Every page in every language has its film (ru 45, others 42, en 45).
