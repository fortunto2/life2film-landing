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

## Tasks

- [ ] Problem scenes in Studio (cropped-in-feed, file-too-big, sideways, too-quiet, noisy, silent-feed, by-hand timeline…), a `scene` column in drafts.json, re-render the drafts

- [x] Engine: one skeleton for every format (layout.rs), GPU encode, 4:5 and 1:1
- [x] Factory: drafts.json (45 tools), factory.py status / draft / serve, review page
- [x] Engine: free `say` voice for drafts; stills from 9:16 when there is no 16:9; capture step `optional`
- [ ] Batch: 45 drafts (running), then fix the ones that failed
- [ ] Rustam reviews the drafts → finals for the approved ones
- [ ] `factory.py site <slug>`: approved 16:9 film + poster into `public/video/tools`, deploy
- [ ] Manual scenarios for the 4 recorders
- [ ] `studio publish`: placements → YouTube (yt_upload), Instagram (ig_upload), Telegram; approve window
- [ ] TikTok developer app (Rustam: account + app registration), then the inbox upload
- [ ] Move the review page into Studio (`studio review <dir>`) so other projects get it
