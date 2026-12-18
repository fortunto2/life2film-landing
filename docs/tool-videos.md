# Tool promo videos (YouTube Shorts first)

Track started 5 Dec 2026 (Rustam). ~30 s per tool (never over 60), hook in the first 2 s, the live tool
working, end card with the URL. Job: traffic from YouTube to the tool page. On the page the video sits
below the tool and the app offers; the page works without it.

## Watch pages

The portrait player links to `/watch/<slug>/` or `/<language>/watch/<slug>/` for a dubbed film. The audio determines the watch URL. Link fallback players to the English page. Keep the tool and watch pages self-canonical. Only the English watch pages are indexed (`indexedWatch` in `src/lib/watch.ts`, Rustam 2026-12-17): a dubbed film already plays with its VideoObject on the localized tool page, so localized watch pages are `noindex, follow`, carry no hreflang and stay out of both sitemaps. The player, VideoObject and `/video-sitemap.xml` use the same media URLs. The video sitemap lists only the English watch pages.

The shared kit builds the English sequence from both catalogs. When either catalog changes, ship the new film with the tool and sync the superduper-tools revision on both sites. Check that every next link has a reciprocal previous link across domains. Keep each dubbed feed in its own language.

## Where things live (course correction, 5 Dec: the engine is SuperDuperAI Studio)

- Engine: `~/startups/active/superduperai-studio` (crate `production`, CLI `studio`), worktree
  `~/orca/workspaces/superduperai-studio/tool-demo` (branch fortunto2/tool-demo). Added there:
  `format: "16:9"`, brand look as library data (`lib:brands/life2film`, rings from rive/wheel/gen.py),
  slide types `rings` (sting / hook / end card) and `web` (the live tool recording + motif), layers
  `captions` and `sweep`, the web door of `studio capture` (Playwright, our domains only), template
  `tool-demo`, use case `studio tool-demo <dir> <slug>`.
- The Studio project folder for this site's tool videos is `video/` here (PROJECT.md, brands/,
  products/, creatives/, assets/; `out/` and recordings outside git). Copy (hooks, voice lines,
  recording steps) is the site's, so it lives here, not in Studio or superduper-tools.
- Outputs served: `public/video/tools/<slug>-16x9.mp4`, `-poster.jpg`, `-og.jpg`. For YouTube (not
  served): `video/out/tools/<slug>/` 9:16 mp4, thumb.jpg 1280x720, youtube.md.
- Served as static files under `/video/` (outside `_routes.json`, no Function): Cloudflare answers Range
  with 206 there (checked on /video/hero.mp4, 5 Dec). DKIM needed a Function only because its mp4 sat
  under `/blog/*`, which goes through the middleware.

## Decisions (5 Dec)

- Voice: Cartesia "Molly - Upbeat Conversationalist" (03b1c65d-4b7f-4c09-91a8-e2f6f78cb2c9), atempo 1.10,
  one line per slide (the DKIM method), slide length from its line. Paid: Rustam named Cartesia in the
  brief; takes stay `estimated` in the ledger (approve is a human's line).
- Footage: synthetic (ffmpeg lavfi shots, an sdsp-chain song at 128 BPM). Rustam's own clips all have
  people in them (kids, family): no consent, so none used.
- Style: the LIFE2FILM rings (14 rings, gen.py numbers), brand gradient, Space Grotesk, #050506 + blue glow
  like the home page. One ~1 s ring sting opens every clip and resolves into the logo on the end card.
- Per-tool og already existed (16 Nov, `src/integrations/og-cards.mjs`); the video's frame replaces it
  only on English pages with a video.

## Tasks

- [x] style probe (superduper-tools/video, abandoned for Studio; ring JS moved over)
- [x] Studio: format 16:9, brand look, rings + web slides, captions + sweep layers, web capture, tool-demo
- [x] style frame + 5 s sting test, compare with the home page by eye
- [x] pilot: bpm-detector, scene-detector, auto-montage (9:16 + 16:9, og, thumb, youtube.md)
- [x] site: video block below the tool, preload none, poster, `video_played`, VideoObject JSON-LD, og
- [ ] build + browser check, deploy, live check (206, play, og)
- [ ] predictions.jsonl + traffic journal in video-analyzer
- [x] skill (written; ad-video is untracked in solo-factory, not committed): solo:ad-video gets the tool-demo recipe (generic)
- [ ] commit + push: landing (merge worktree to main), studio worktree (commit --only), solo-factory
- next: video-splitter (RU too), video-to-frames; Russian VO; `studio matrix` hook variants per tool

## Pilots (5 Dec): one command each, `studio tool-demo video <slug>` (binary built from the tool-demo worktree)

| Tool | Length | Hook | Notes |
|---|---|---|---|
| bpm-detector | 22.3 s | 128 BPM | song = lib:music/beat-128 (own, CC0) |
| scene-detector | 20.7 s | 9 shots | fixture made of 9 generator shots; cellauto removed (the tool rightly split it) |
| auto-montage | 18.8 s | 0:15 | 5 generator clips + beat-128; the tool's own output is the hook picture |

Mix -16 LUFS, music about -34 under the voice. Voice: Cartesia Molly, 13 lines, ledger `estimated`
(made under the brief's word, not `studio approve`d). Shorts 9:16 + youtube.md + thumb in
`video/out/tools/<slug>/` (not in git); sent to Rustam in Telegram 5 Dec.

## v3 (5 Dec evening): Rustam's review of the mark films

- [ ] brand book into Studio: `library/brands/life2film/` (Figma export, Manitou 2019: mark, lockup,
      patterns, deck, tokens); the look points at it. Ground #000023, not black
- [ ] the mark is the real logo: inner whole ring + outer ring broken in three (gaps 16°), thick
      (width = 0.163 of the outer radius), the SVG's diagonal gradient. No play triangle in the end
- [ ] the 14 thin rings are the PATTERN (deck: background), not the logo: dim, behind, slow
- [ ] music: a circular sound wave from the real track + a flash on every beat
- [ ] real footage instead of generator fixtures: USA (Chicago, SF), sea/water; Rustam, Alina,
      Azalia allowed (said 5 Dec). Re-capture the tool runs with them
- [ ] render, look, site, deploy, Telegram

## The template is fixed (5 Dec, night): auto-montage v9 approved

Rustam: «ролик мне уже нравится, оставляем такой шаблон». The engine side is Studio
`library/templates/tool-demo/README.md`: the story order, the rules from each review, and the
approved brief and capture as an example. It ships with Studio 690baa9. Every tool's film is now
`briefs/<slug>.json` + `products/<slug>.json` `run` + `studio tool-demo video <slug>`.

Per tool, before recording, check the tool itself on camera. If it shows a wall of text or a list
of file names, or a result can't be seen, fix the tool first, deploy it, then record. Auto-montage
got clip stills and the EDL/FCPXML/OTIO export this way.

Queue (status: ✅ film approved · 🟡 brief to write · ⬜ not started):
- ✅ auto-montage (v9; 16:9 rendered, not reviewed)
- 🟡 bpm-detector: the problem is cuts off the beat; the result is beats on the song's wave; the
  export is markers to Premiere/Resolve/Final Cut (exists in the tool)
- 🟡 scene-detector: the problem is scrubbing for cuts; the result is every shot found, thumbnails
  on the timeline; the export is the cut list (exists in the tool)
- ⬜ then by traffic (superduper-analytics, tool_run per tool, last 30 days): the other 46 tools
- Site: the three films go into the tool pages after bpm and scene are approved, then deploy.
