# CLAUDE.md — life2film.com (landing + free browser tools)

Astro site: the Life2Film app's landing, blog, guides and 49 free tools that run in the browser
(mediabunny/WebCodecs, Whisper via transformers.js, nothing uploaded). Languages: en (root), ru,
es, pt, id, tr, ar. Deploys from this Mac to Cloudflare Pages, not from GitHub.

Rules here, not measurements. Findings with numbers go to the brain (solograph `capture`) and the
traffic journal in video-analyzer `DirectorOS/docs/plan/traffic_20261120/plan.md`.

## Commands

```sh
npx astro check && npx vitest run      # types + tests (both must be green before a commit)
npx astro build && npx astro preview --port 4392
npm run deploy                         # build + check-links (refuses a broken internal href) + wrangler, then sends the sitemap (seo submit)
npm run new-tool -- <slug> <Component> <everyday|create|audio|engine>
npm run bump-tools                     # pin superduper-tools to its HEAD (package.json, pnpm-workspace, lock)
REGISTRY_WRITE=1 npx vitest run src/lib/registry.test.ts   # write this site's rows into the shared registry
seo reindex <url>                      # after a title/H1 change on a live page
```

pnpm install needs `CI=true … --config.confirmModulesPurge=false` from a script (it asks otherwise);
`pnpm-workspace.yaml` must keep `packages: ['.']` or every pnpm command refuses.

## A tool is a set of files that must agree

`npm run new-tool` writes the set; `src/lib/tool-structure.test.ts` keeps it whole:
- `src/pages/tools/<slug>.astro` (en) and `src/pages/[lang]/tools/<slug>.astro` (built **only** for
  languages with a translation in `src/lib/tools/<lang>*.ts`, so no English duplicate under /ru/);
- `src/components/tools/<Component>.astro`, client half on `mountTool` from `superduper-tools/shell`;
- the text in `TOOLS` (`src/lib/tools.ts`, `tool-edits.ts`, `tool-text.ts`), no TODO left;
- the core in `src/lib/<slug>.ts` with a test that a mutation turns red;
- a demo film (`src/lib/tool-videos.test.ts` fails without one): `video/factory/demo_films.py`, steps in
  `docs/tool-films-factory.md`, "A new tool's film".

After adding or renaming a tool: registry write → commit + push superduper-tools → `npm run
bump-tools` here → deploy → `pnpm update superduper-tools`, build, deploy on superduperai-site.
A site shows the registry as of the commit it pins.

## Filming a tool

A tool component's root is `<div class="tool" slot="tool" data-film="subject">` (the scaffold writes
it; `tool-structure.test.ts` refuses a component without it). Studio's `capture` films that block alone,
scaled to the frame: nothing outside it reaches a promo film (no heading, app offer, article, footer).
Inside the block, `data-film="skip"` hides a part from the camera. Promo films: `video/factory/`,
rules in `docs/tool-films-factory.md`.

## Shared code (do not copy it again)

- Design: any UI work follows `node_modules/superduper-site-kit/design/AGENTS.md`: read `DESIGN.md` here
  and in the kit, reuse kit pieces (`astro/`, `theme.css` utilities, `components.css` controls), tokens
  only, a Claude Design canvas (system "SuperDuperAI") before a visible change. The brand is the kit's
  `design/brands/life2film.css`: change it there, never here. `npm run gate` is the design gate; the build and `.solo-verify` (the Stop gate, every
  turn) run it.
  design-canvas: https://claude.ai/artifact/NrXab2LZBrGpFZLphApXhA (this site's pages in Claude Design; a new page is an artboard there first)

- `superduper-tools` (`~/startups/shared/superduper-tools`): registry, `mountTool`, dropzone, copy,
  SEO helpers. Its README is the spec.
- `src/lib/canvas-out.ts`: `openVideo` + `canvasMp4` — every canvas renderer opens and encodes here.
- `src/lib/audio-io.ts`: `trackStereo` (decode a track to 48 kHz stereo) + `pushStereo`.
- `src/lib/redraw.ts` (`redrawVideo`: fade, border, progress bar), `silence.ts` `renderRanges`
  (remove silence, cut part), `split-screen.ts` `compose` (split screen, collage).
- `src/components/toolkit/`: `ToolStrings` (`#i18n`, `#words`), `ToolDrop` (the dropzone), `ToolStatus`
  (status line + bar). A tool component writes only its own controls between them.
- `src/lib/strings.ts`: `el`, `toolWords`, `toolStrings`, `fill`, `baseName` for client scripts;
  `src/lib/tool-dom.ts`: `showStatus`, `hideStatus`, `dropHover` for the tools not on `mountTool` (24 of 51; three cannot move, see Pitfalls).
- `toolLangPaths(slug)` is the whole `getStaticPaths` of a locale page; `Tool.starts` / `Tool.after`
  in the registry tell `ToolPage` when the wait offer starts and which app line fits.
- A film on a page is our own file, never a YouTube embed (Rustam, 2026-12-27; YouTube is for promotion):
  `src/components/SiteFilm.astro`, files in `public/video/film/`, under 25 MB each (the Pages limit).
  `src/lib/tool-videos.test.ts` refuses an embed in `src`.
- `toolName(slug, lang, fallback)` for a tool's name in a language; never rebuild heading+accent.
- vitest cannot load the package's code (pnpm keeps it in a directory with `#`): tests import its
  types and read its JSON only.

## Media pitfalls (each cost real users)

- mediabunny only through `loadMediabunny()` (`encode.ts`): it forces `useStreamReader: false`, because
  leftover `blob.stream()` readers made Android Chrome fail later reads as «TypeError: network error».
- Sound only through `decodeAnyAudio` / `trackStereo` (`audio-io.ts`), never raw `decodeAudioData`: it
  refuses video containers and some mp4 on Safari/Firefox (a test fails on any other caller).
- `canDecode()` checks the config only: Safari/Android AAC decoders still throw mid-track, so decode
  loops must survive it (`decodedUntilFailure`) but rethrow `isFileLost` errors.
- Group `tool_failed` by `props.cfg` `head=` too: AVI/MPEG-PS (no demuxer) and sub-0.5 MB stubs look
  like «no video track» in `reason` alone.

## Pitfalls in a tool's client script

- A probe (or opened source) belongs to the file it was made from: `open()` records the latest pick,
  clears the old result and drops an answer for an earlier file. Otherwise Run encodes file B with
  file A's size (five tools did, 2 Dec 2026).
- A refusal is an event: an early `return` with a status line also calls `toolFailed`. Silence reads
  in analytics as «pressed the button and left» (resize-video: 8 runs, 0 saved, 0 failures).
- Do not move a tool onto `mountTool` when a click without a file must show a hint, or when its
  dropzone takes two kinds of file (AddTextToVideo, AudioToVideo, AddLogo): the shell stays silent
  without a file and replaces the main file on any drop.
- Clear a file input after each pick in a tool that keeps a list, or a removed file cannot be picked again.
- Compare a client change with prod by a scripted walk (no file, pick, run, run again, broken file)
  and measure the downloads with ffprobe; in Playwright MCP a script cannot `require('fs')`, save
  results through a page download.

## SEO rules

- One canonical page per search intent across all our sites; another site links to it, never
  copies it. Each hub's JSON-LD lists only its own tools; the «On our other sites» group comes from
  the registry's `externalFor('life2film')`.
- Titles say the query people type (Google Autocomplete), key phrase first, ≤ 70 characters; H1 is
  a verb phrase in RU («Определить BPM песни»), not a noun. Description says it runs in the browser.
- A page in a language exists only with its translation; blog, 404 and Studio pass their real
  `locales` to `Base.astro` (hreflang must never point at a page that is not built).
- `MobileApplication` in `Base.astro` is the iOS app entity, correct on every page; the tool's own
  node is `WebApplication`. HowTo markup: not used (no rich result since 2023).
- Honest growth only: no review asks, no doorway pages, comparisons only on checkable facts.
- Search Console from a script: use the URL-prefix property `https://life2film.com/`; the
  `sc-domain:life2film.com` property answers 403 to the service account (run-loop tick 34, 2026-12-17).
- No title, description or H1 change while a Google core update rolls out (Search Status
  Dashboard): pages at positions 8-11 flip between pages 1 and 2 on their own, so a bet read in that
  window measures the update. Dates: `curl -s https://status.search.google.com/incidents.json` (`end: null`
  = rolling out or only announced; the January 2027 update was announced 16 Dec with no start day). The
  December 2026 update (24 Nov to 18 Dec, spam update 8-9 Dec) cut
  site impressions 3755 -> 2156 a day, mostly queries at positions 4-20 (/tools/video-to-frames/
  'video to frames' at 10.6 -> 12.8, 39 -> 6 impressions a day). Read losses after it ends.

## The app offer on a tool page (one card at a time)

- Before a result: the side card (tabs iPhone | Mac: App Store link | the Studio page, not the .dmg),
  the footer button. The line under the heading (`-top`) was cut 6 Dec 2026: the side card says it. After a result: ONE card (`#appAfter`), picked by device: App Store on iOS, QR +
  «email me the link» (+ a Studio link on a Mac) on a computer, the Android waitlist on Android. The
  bottom card hides while it shows (CSS `~`). Never stack a second offer under the result: two cards
  of two products read as a pile (cut 6 Dec 2026).
- Every offer keeps its `data-sda-placement` (`tool-<slug>`, `-top`, `-result`, `-wait`): the loop
  reads clicks per placement. Moving an offer = same placement, not a new one.
- `POST /api/phone-link` (functions/api/phone-link.js, lib `phone-link.ts`): one email through
  Mailroom with `life2film.com/go/mail-<tool>`; limits 1/address/day, 3/network/day, 300/site/day;
  over a limit it answers as if sent. Secrets on Pages: `MAILROOM_KEY` (sending key, news.life2film.com),
  `LINK_SALT`, `TURNSTILE_SECRET`.
- Every form that makes us send mail (`/api/waitlist`, `/api/phone-link`) sends a Turnstile token
  (`superduper-site-kit/turnstile-client`) that the Function verifies before storing or mailing
  (`superduper-site-kit/turnstile`: fails closed, our hostnames from `src/lib/turnstile.ts` + the form's
  action); the waitlist also takes 3 posts per network an hour. `site-mail-gate` in build and deploy
  refuses a mail-sending file under functions/ or src/lib without `verifyTurnstile`. These
  Functions post to Mailroom with an API key that skips Mailroom's own captcha: never add a mail-sending
  form without both (the waitlist was bombed 13-14 Dec 2026). Every mail this site sends carries Mailroom tag `source=life2film`.

## A second session in this repo

Another session often has uncommitted work in the main tree. Work in `git worktree add -b <name>
~/startups/.worktrees/<name> origin/main`; a fresh worktree needs `CI=true pnpm install
--config.confirmModulesPurge=false` and `npx astro sync` (else `astro:content` fails to resolve), and
`pnpm install` again after merging a commit that moved `superduper-site-kit`. Deploy from the worktree
with `npm run deploy` only after merging local `main` (an unpushed commit there would be rolled back
live), push `HEAD:main`, `git merge --ff-only` in the main tree, `git worktree remove`.

## Verifying a change

Walk the tool in real Chrome (Playwright `chromium.launch({ channel: 'chrome' })`) on the preview,
with a fixture made by ffmpeg, and measure the output (ffprobe, volumedetect, frame checks) — not
"it saved a file". Then the same on prod after deploy. Mutations are reverted by copy + sha256,
never `git checkout`.

A tool page maps to its component through its page file (`src/pages/tools/<slug>.astro` imports it),
never through the slug's words: `blur-background-video` is `RemoveVideoBackground`. A failure path is
benched by swapping a WebCodecs class in `add_init_script`, clicking `#run` (tools fire `tool_failed`
only after it) and reading `window.sda` calls: `_work/blur-ctx/bench.py` is the pattern.

A change to a component's imports or shared markup: build before and after and diff the HTML of every
page (hashes of `/_astro/*` masked). Astro orders a page's stylesheets by import positions, so an
added import can move a tool's CSS past `ToolPage.css` and flip rules that tie on specificity
(the AI-NOTE in `ToolPage.astro` has the cause). `npm run check:links` on a build
refuses that flip and a file input with `multiple="…"`.

## Commits

`git add -N` new files, `git commit --only <files>`; push with
`env -u LLM_PROVIDER -u LLM_BASE_URL -u LLM_MODEL -u LLM_USE_CHAT_API -u OPENAI_API_KEY git push`.
Analytics is superduper-analytics (`src/lib/track.ts`), not PostHog.
