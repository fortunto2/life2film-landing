# Tool films: the factory (5 Dec 2026)

Rustam, on approving BPM v2: «превратить в фабрику, не вручную… все 50 роликов черновые, дашборд
да/нет/комментарий, реестр у кого есть ролик, сразу на сайт, ссылки и метаданные в одном месте, единый
центр заливки во все соцсети».

## How it works

```
drafts.json ──► factory.py draft ──► briefs/ + products/ ──► studio tool-demo ──► out/<slug>-916.mp4
(one row per tool)    (free voice, 9:16 only)                 (capture, voice, render)
                                                                         │
reviews.json ◄── review page (factory.py serve, :4400) ◄── films.json ◄──┘ (factory.py status)
   yes ──► final: paid voice, every format ──► site (public/video/tools) ──► placements (social)
```

- **Registry: `video/factory/films.json`.** One row per tool: its state (none, brief, draft,
  failed, final, approved, rejected, manual), the films per format, whether the site has one,
  the review, the YouTube metadata, and `placements`, the list of where it was published. Rebuilt
  by `factory.py status`. Placements survive a rebuild.
- **Drafts: `video/factory/drafts.json`.** One row per tool: the problem, the hook, the verb, the
  input type. `factory.py draft` writes a brief and a capture scenario from a row, using the
  generic scenario:
  1. hide everything below the tool;
  2. drop the fixture onto `#file`;
  3. press `#run`, and save the download if there is one.

  Then it builds the film with the free voice (macOS `say`), in 9:16 only, about 30 s per tool. A
  hand-written brief (auto-montage, bpm-detector, scene-detector) is never overwritten.
- **Review: `factory.py serve` → http://127.0.0.1:4400.** Cards with the film, Yes / No and a
  comment, saved at once to `reviews.json`. Keys: J/K move, Y/N decide, space plays. It also shows
  the publishing metadata and the placements.
- **Manual tools** (screen-recorder, webcam-recorder, voice-recorder, tap-tempo) record a screen, a
  camera, a microphone or taps, so the generic scenario cannot film them. Each needs its own
  scenario.

## From a draft to a final film

A film Rustam approves gets a hand pass on its brief. That brief has:
- a story;
- the export step if the tool has one;
- a `result` slide if there is something to show;
- the paid voice (Cartesia, through `studio approve`);
- `formats: ["9:16","16:9","4:5","1:1"]`.

## Distribution: one centre, a human presses publish

**Where it lives.** Studio already has the entity: `placement` (context `distribution`): a
creative on a channel, its tracking link, the platform id and a status (`prepared`, `published`,
`paused`, `stopped`). It is "prepared here, published by a human". So the centre is the Studio
project (`video/`), with `films.json` as its readable index.

**Who uploads.** A `studio publish` use case (to build). It reads the approved placements, uploads
through each channel's API, and writes back the URL and the date. Our rule for outbound messages
covers this: the agent prepares, and the human approves in the approval window. A placement is
prepared in bulk; publishing waits for his approval.

| Channel | Format | How | Have it? |
|---|---|---|---|
| YouTube Shorts + long | 9:16, 16:9 | YouTube Data API v3 (OAuth) | yes: `video-analyzer/scripts/yt_upload.py`, skill `youtube-publish` |
| Instagram Reels (@life2film) | 9:16 | Instagram Graph API, content publishing (needs a public video URL) | yes: `video-analyzer/scripts/ig_upload.py` |
| TikTok | 9:16 | Content Posting API; until the app passes TikTok's audit, only "upload to inbox" (he finishes the post in the app) or private posts (to check) | no: needs a TikTok developer app |
| Facebook page | 9:16 / 4:5 | Graph API, the same Meta app as Instagram | no |
| Telegram @life2film | any | Bot API `sendVideo` | partial: `control-bot` |
| LinkedIn | 1:1 / 16:9 | API needs an approved app; the account-risk rule says read-only, so by hand | manual |
| X | — | no active account | — |
| Our site | 16:9 + poster | `public/video/tools/<slug>-16x9.mp4`; the page already has a `section.film` | yes (BPM has one) |

**Ready-made alternative:** Postiz (open source, self-hosted; YouTube, Instagram, TikTok,
LinkedIn, X, Facebook, Pinterest from one queue). It would replace our own uploaders, but it adds
a service to run and its own auth for each network. We already have YouTube and Instagram in our
own stack. Recommendation: our own `studio publish` over placements, and Postiz only if TikTok's
audit and LinkedIn stall.

**Metadata, one place.** The `youtube` block in each brief (title, description, tags, links) is
the base for every channel: the title and description adapt per channel, and a tracking link
(`utm_source=<channel>&utm_campaign=<slug>`) is added. They are written into the placement when it
is prepared.

## Rustam's rule after the first drafts (5 Dec 2026)

Every film: **the problem, drawn so you recognise it** (a scene, not an icon) → our solution (the
tool) → the arguments → the end. Example: add-border opens on a phone feed where the video is
cropped. Engine: the `problem` slide gets `scene` kinds built from our fixtures, one per draft row.

## Rules from Rustam's review of the drafts (5 Dec 2026, 23 films marked)

Calibrated on his comments; they hold for every tool film, marked or not.

1. **The problem, drawn.** The film opens on the pain as the viewer meets it (a cropped feed, a refused
   file), never an icon. (add-border, add-logo)
2. **The example first.** Right after the problem, show what the tool makes: before → after, the real
   output of the real run. "Где бумеранг? пример надо вначале", "нет результата, вначале до и после",
   "вначале надо сравнение". (boomerang, fade, photos-to-video, blur, key-finder, loop)
3. **Sound is shown as sound.** An audio tool draws waveforms: the song as a wave, before and after
   (two pitches, one wave evened out, a track that leaves the video). (audio-cutter, change-key,
   remove-audio, audio-converter)
4. **Text is big.** Subtitles and captions in the film are readable at a glance, as large as the frame
   allows. (burn-subtitles, auto-subtitles)
5. **No error on camera.** A run that fails is not filmed: the capture refuses it (`must_work`), and
   the fixtures carry what the tool needs (video with sound, speech, speech with hum).
   (normalize-audio, remove-background-noise)
6. **Only the tool.** The capture films the block the page marks `data-film="subject"`, zoomed to the
   frame: no footer, no app offer, no article, no heading. (audio-to-video)
7. **Many options → show many.** Where the value is choice (formats), flip through them fast.
   (audio-converter)
8. **A weak result is a tool bug.** If the output does not convince on camera, fix the tool, not the
   film. (cut-part-of-video)

### Second review (6 Dec 2026, 9 more films)

9. **Sound is heard, not only seen.** A tool whose result is a sound plays it: before, then after,
   the voice silent and the music stepped aside (`hook.hear`; both cuts moved by one gain, so a
   quiet before stays quiet). «чтоб по звуку было понятно, что происходит». (volume-booster)
10. **Contrast, for a viewer who is not trying.** Pick the input and the setting that make the change
    obvious: a heavy 1080p file for a compressor, 4× not 2×, a dark clip for filters, a loud hum for
    noise removal. Details big: sizes and percent on the labels. (resize, speed, filters)
11. **One picture when one is enough.** An overlay (progress bar) reads in the after alone; a tool
    whose result is its screen (video info, key, timeline) opens on that screen, not on before/after.
    (progress-bar, video-editor, video-info)
12. **No cut inside an example clip** unless the tool is about cuts: a stray second person in a
    boomerang or a reverse reads as a bug. (resize, boomerang)
13. **A number on screen is measured from the run**, never hoped for in a draft row (video-info said
    60 fps over a 30 fps file; splitter said 6 Shorts and found 1).

## Tasks

- [ ] Problem scenes in Studio (cropped-in-feed, file-too-big, sideways, too-quiet, noisy, silent-feed, by-hand timeline…), a `scene` column in drafts.json, re-render the drafts

- [x] Engine: one skeleton for every format (layout.rs), GPU encode, 4:5 and 1:1
- [x] Factory: drafts.json (45 tools), factory.py status / draft / serve, review page
- [x] Engine: free `say` voice for drafts; stills from 9:16 when there is no 16:9; capture step `optional`
- [ ] Batch: 45 drafts (running), then fix the ones that failed
- [ ] Rustam reviews the drafts → finals for the approved ones
- [ ] `factory.py site <slug>`: approved 16:9 film + poster into `public/video/tools`, deploy
- [x] Manual scenarios for the three recorders and Tap Tempo
- [ ] `studio publish`: placements → YouTube (yt_upload), Instagram (ig_upload), Telegram; approve window
- [ ] TikTok developer app (Rustam: account + app registration), then the inbox upload
- [ ] Move the review page into Studio (`studio review <dir>`) so other projects get it

## Films in the site's languages (`video/factory/l10n.py`, 6 Dec 2026)

A film in ru, es, pt, id, tr or ar is the English brief with its words translated (`l10n/<lang>.json`,
the shape of `l10n/en.json` from `l10n.py export`). The example (before/after) is the English one's
files; the tool is filmed again on `/<lang>/tools/<slug>/`, so its buttons speak the language; the same
Cartesia voice reads the lines (brief `lang`), whisper hears them back for the captions; a chip is
`{text, icon}` so a translated chip keeps its icon. Made only where the tool has a page in that language.

    python3 video/factory/l10n.py draft ru [slug…]   # out/<slug>-ru-916.mp4
    python3 video/factory/l10n.py site ru [slug…]    # public/video/tools/<slug>-916-ru.mp4, langs in tool-shorts.json

A new English film or a changed line: `l10n.py export`, translate the new keys, `draft` again.

## Trailer of the tools (`video/factory/trailer.py`)

One cut of the tools hub, in every site language, rebuilt from the tool films already rendered:
`uv run video/factory/trailer.py weekly` = `rank` (top 12 by `tool_run`, 30 days, humans only, plus the
4 newest tool pages) → `build --lang <l>` for en ru es pt id tr ar (9:16 for Reels/TikTok/Shorts, 16:9
for YouTube/X and the hub) → `video/factory/weekly/<YYYY-Www>/` with the files and `post.md` (text and
utm links per language). `site` copies the 16:9 web cut into `public/video/tools/trailer-<lang>-169.mp4`;
the hub (`ToolsHub.astro`) shows it when the file exists and counts `video_played` as `tools-trailer`.
Each tool gives its before/after slide (or the last step, when the film has no example) cut to six beats
of `beat-128`, so every cut is on a beat. Text cards render in Chrome, so Arabic and Cyrillic shape right.
A language without a tool's film skips that tool. Posting to socials is by hand from `post.md`.

## Recording inputs and tap tempo (16 Dec 2026)

The three recorders and Tap Tempo use the same Studio rings, numbered web cards, score and final URL as the BPM film. The capture uses Chrome with virtual inputs only. The screen stream replays the local Tap Tempo example, the camera stream is a procedural color wheel and the mic plays an original synthesized sentence. Each recorder saves through the real tool. The voice film plays the resulting WAV. Eight taps 500 ms apart produce 120 BPM.

From the repository root, after building the site, use the cached Solo Factory VoxCPM2 model, Chrome, the kit browser and the Studio build used by factory.py. Use a fresh ignored staging directory. Run the capture in this order because the screen input uses the Tap Tempo frames.

```sh
mkdir -p _work/studio/assets _work/studio/out video/out
cp -R video/brands video/products video/creatives video/PROJECT.md _work/studio/
python3 video/factory/manual-voice.py
node video/factory/manual-capture.mjs tap-tempo screen-recorder webcam-recorder voice-recorder
for slug in tap-tempo screen-recorder webcam-recorder voice-recorder; do
  python3 video/factory/manual-render.py "$slug" || break
done
```

The local WAV cache is keyed by tool and line number. Remove the changed take before rerecording. Check the three downloads with ffprobe. Review each web cut, poster, captions, sound and URL before committing. The original Auto Montage, Scene Detector and BPM Finder projects also have vertical creatives. Their horizontal films remain available on English pages.

## Search and share metadata

Each short's player, og:video and VideoObject must resolve to the same file. Use the actual spoken language, duration and first publication date in tool-shorts.json, including lang_seconds and lang_at for dubbed files. Preserve those fields when replacing the English cut. Keep the JPEG poster at a stable crawlable URL and use it as thumbnailUrl. The OG integration generates a separate landscape share image.

The tool is the main content of these pages. Google requires a dedicated viewing experience for video search features. See [video best practices](https://developers.google.com/search/docs/appearance/video) and [VideoObject properties](https://developers.google.com/search/docs/appearance/structured-data/video). A rebuild must preserve the original publication date.

## A new tool's film (26 Dec 2026)

Every tool page has a demo film (Rustam). `src/lib/tool-videos.test.ts` fails while a page has none, so the
film ships with the tool. The recording needs a page to open: a local preview of the build
(`localhost` is allowed) or the live site.

The voice of new films is Rustam's own, `lib:voices/rustam-ads` (ElevenLabs through Studio). His standing
permission covers projects inside the studio space, so `video/factory/demo_films.py` builds in
`studio-space/projects/life2film-tool-demos` and keeps the words, the scenario and the languages here:

    uv run --with pillow python video/factory/scenery_fixtures.py    # inputs: our scenery, no people
    python3 video/factory/demo_films.py build <slug> <slug>-ru …      # record, voice, render
    python3 video/factory/demo_films.py site  <slug> <slug>-ru …      # public/video/tools + tool-shorts.json

Captions listen with Parakeet: `hf download istupakov/parakeet-tdt-0.6b-v3-onnx`, or `PARAKEET_MODEL_DIR`
at a folder with the int8 files under the plain names. Look at the frames before `site`.
