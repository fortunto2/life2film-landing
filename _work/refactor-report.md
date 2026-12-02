> **Handoff, 2 Dec 2026 (parked).**
> State: everything is in main (`bc75543`) and deployed (Pages `1d2538e4`); tree clean, no WIP; this note is the only commit on the branch after main.
> Left: AddTextToVideo, AudioToVideo, AddLogo and the multi-file tools need a shell change before `mountTool`; scripts over 150 lines; `encodeDetailed` (222 lines); losing CSS rules in CutSection, SceneDetector, VideoSplitter, BpmDetector.
> For superduper-tools: `messageOf` shows English text inside localized lines; `mountTool` does not clear the file input.
> Read in a week: `tool_failed` «network error» on Android (was ~60 in 7 days) and resize-video saved/run (was 0 of 8).
> Next command: `npx astro check && npx vitest run`, then pick the next item from "Left after this pass" below.

# Refactor report: web tools (life2film-landing)

Branch `fortunto2/refactor-l2f-tools`, 2 Dec 2026, unattended run. Scope: `src/pages/tools`,
`src/pages/[lang]/tools`, `src/components/tools`, `src/lib/tools`. Goal: one structure for the
tools, less duplication, every URL and its SEO metadata unchanged.

## Baseline (commit 69c3803, before any change)

| Check | Result |
|---|---|
| `npx astro check` | exit 0: 0 errors, 0 warnings, 70 hints |
| `npx vitest run` | exit 0: 44 files, 246 tests passed |
| `npx astro build` | exit 0: 422 pages |

Nothing was red at the start. There is no lint script in `package.json` (no ESLint config), so
types + tests + build are the whole gate.

Reference for "SEO unchanged": the baseline `dist/` was copied aside and every `.html`, `.md`,
`.txt`, `.xml`, `.json` in it (577 files) is compared with the build after the change, with only
the content hashes of `/_astro/*.js|css` file names masked.

## Constraints that changed the plan mid-run

- The Mac was overloaded (load average 200-370, other agents running). The orchestrator's note at
  ~14:34: limited parallelism, no dev servers, at most one more full build, delete build artefacts.
- A parallel agent (worktree `fix-tool-failures`) owns logic in `src/lib/*.ts`; this branch keeps
  to components and pages. In `src/lib` this branch touched only `tools/index.ts`, `strings.ts`
  (additions) and two test files; it was told so over Orca orchestration.

Because of the first point the planned move of ~20 hand-wired client scripts onto `mountTool` was
dropped: it changes behaviour in the browser and CLAUDE.md asks for a walk in real Chrome with a
measured output per tool, which needs a preview server and several builds. See "Left".

## Debt found, ranked by payoff

1. Markup copy-paste: the hidden strings spans, the dropzone label and the status block were
   written out in 46-49 of 51 tool components. **Done.**
2. Locale pages: 52 files each carried the same 25-line `getStaticPaths` + comment. **Done.**
3. Client helpers repeated per component: `el` (50 files), the `#words` parse (43), the
   file-stem regex (37 call sites). **Done.**
4. Hand-wired shell: 38 of 51 components keep their own `status()`, drag listeners and `busy`
   flag instead of `mountTool` (33-36 copies). **Left**, see below.
5. `ToolPage.astro` knows tools by slug (`waitMode`, `phoneAfter` lists). **Done.**
6. `encodeDetailed` in `src/lib/encode.ts` is 222 lines (limit 150). **Left**: the parallel
   agent's territory.
7. Client scripts over 150 lines inside components: SceneDetector 435, VideoTrimmer 420,
   VideoSplitter 401, BpmDetector 355, VideoCompressor 320, VideoToMp3 157, VideoToFrames 156.
   **Left.**
8. Modules over 1000 lines: none (`tool-text.ts` 964, `tools/ru.ts` 963, `tool-edits.ts` 946 are
   data and close to the limit).

## What changed, per commit

| Commit | What | Why |
|---|---|---|
| `f9242ad` | 52 locale pages call `toolLangPaths(slug)` (in `src/lib/tools/index.ts`, tested) | Each page file repeated the same `getStaticPaths` body and a 9-line comment. Pages still name their component statically, which is what keeps per-tool CSS split. |
| `5b6c7a1` | `src/components/toolkit/`: `ToolStrings`, `ToolDrop`, `ToolStatus`; 50 components use them | The hidden strings spans, the dropzone and the status block were written out 46-49 times. Same ids and classes, so no client script changed. |
| `664c922` | `el`, `toolWords`, `baseName` in `src/lib/strings.ts`; `npm run new-tool` writes the partials and helpers | 50, 43 and 37 inline copies. Test for `fill` and `baseName`. |
| `b340562` | `Tool.starts` / `Tool.after` in the registry; `ToolPage` reads them | The page component listed tools by slug in two places (leaky layer: the framework layer knew entity instances). |
| `73d9208` | `showStatus`, `dropHover` in `src/lib/tool-dom.ts` (tested with plain objects) | 30 byte-identical `status()` functions and 26 identical listener pairs in hand-wired tools. `showStatus` is imported under the name `status`, so it is hoisted like the declaration it replaces. |
| `415c5ca` | Fixes for two regressions introduced by `5b6c7a1` | See "Regressions caught". |
| `e2efcf9` | Review fixes: 7 remaining multi-line drag-hover loops, leftover `el`/`baseName` copies, `showStatus` tolerates a bar-less status, structure test "a component that reads its words renders them", CLAUDE.md | `/code-review high` on `main...HEAD`: no correctness bugs, 7 nits; 6 fixed, 1 declined (below). |

Net against main: 118 files, +901 / -1846 lines; `src/components/tools` went from 8541 to 7892 lines.

## Regressions caught by the HTML diff (both fixed in `415c5ca`)

1. `ToolDrop` wrote `multiple={multiple}`. Astro renders a false value as `multiple="false"`, and a
   browser treats any `multiple` attribute as true: every single-file input would have accepted
   several files. Types and tests were green. Now one of two inputs is written out.
2. Stylesheet order. Astro sorts a page's `<link rel=stylesheet>` by the sum of import positions on
   the path to each style. `ToolPage.css` sat at 6 (through `AgentBlock`, imported third); tools
   sat at 4-5. Three partial imports moved 35 tools to 6-8, so on 230 pages the tool's CSS loaded
   after `ToolPage.css` instead of before. The CSS files themselves were byte-identical, but
   `select[cid]` in BpmDetector, `input[cid][type=text]` in CutSection and `.fps select` / `.tool
   select` in SceneDetector and VideoSplitter tie on specificity with `.tool select` /
   `.tool input[type=text]` in ToolPage, and the later sheet wins. Fix: `AgentBlock` and `AgentUse`
   are imported last in `ToolPage.astro` (AI-NOTE there); ToolPage.css now sorts at 11.

## Checks before / after

| Check | Baseline | After (HEAD `e2efcf9`) |
|---|---|---|
| `astro check` | 0 errors, 0 warnings, 70 hints | 0 errors, 0 warnings, 70 hints |
| `vitest run` | 44 files, 246 tests | 46 files, 257 tests |
| `astro build` | 422 pages | 422 pages (built before `415c5ca`, see below) |
| CSS files in `dist/_astro` | 53 | 53, all byte-identical to baseline |

HTML/SEO comparison, 579 files (577 + the two sitemap files that the baseline snapshot missed
because it was taken before the sitemap integration wrote them):

- After `f9242ad` (first build): all 577 byte-identical.
- Final build (everything except `415c5ca`): 242 byte-identical; the other 337, all under
  `/tools/` and `/<lang>/tools/`, differ only by whitespace between tags, the
  `data-astro-cid-*` attribute on the moved elements, and the two regressions above. With those
  normalised: 0 unexplained differences. Titles, descriptions, canonical, hreflang, JSON-LD, H1,
  body text, llms.txt, markdown twins, sitemap: unchanged.

**Not rebuilt after `415c5ca`.** The orchestrator allowed one build after 14:34 and it was spent
finding the two regressions. What stands behind the fix without a build:
- the `multiple` fix writes the same static attribute forms the components had on main;
- the stylesheet order was modelled with the Astro compiler (import lists of every component, the
  rule from `astro/dist/core/build/graph.js`): the model reproduces both observed builds (main: 39
  of 39 tool stylesheets before ToolPage.css; final build: 35 flipped, which is 230 pages) and
  gives 39 of 39 before again for HEAD.

## Left, and why

- **Hand-wired tools onto `mountTool`** (about 17 simple ones fit: LoopVideo, VideoSpeed,
  ReverseVideo, VolumeBooster, RemoveAudio, RotateVideo, CropVideo, ResizeVideo, CutSection,
  ChangeKey, AudioToVideo, AddLogo, VideoFilters, AddTextToVideo, AudioCutter, VideoToGif, AddMusic).
  It changes browser behaviour and needs the Chrome walk CLAUDE.md asks for; not possible under
  the load limits. Recipe: `onFiles: ([f], via) => { fileChosen(f, via); void open(f); }`, the click
  handler's body becomes `run`, `onError` reports `toolFailed('run', …)`. Does not fit as is:
  AudioJoiner, MergeVideos, PhotosToVideo (collect files across picks; `mountTool` replaces the
  list), the three recorders, TapTempo, the analysis tools that start on a file.
- **`WORDS` tables inside components** (44 components, 7 languages each): they are the tool's UI
  strings next to the markup that uses them. Moving them to `src/lib/tools/<lang>.ts` is a content
  migration with translation risk and no dedup gain.
- **`w.failed.replace('{msg}', …)`** (41 places) could be `fill(w.failed, { msg })`. Cosmetic.
- **Review nit declined:** `ToolDrop` falls back to «Choose a file» when `label` is undefined;
  before, a missing `words.pick` rendered an empty bold line. Every locale has the key today; the
  fallback is the better failure.
- **Client scripts over 150 lines** (7 components) and **`encodeDetailed` (222 lines)**: logic
  changes, the second in the parallel agent's files.
- **Mutation runs** on the new tests were not done (load).

## Risks for whoever merges

1. **Build and diff before deploying.** One command pair confirms `415c5ca`:
   `npx astro build`, then check on any tool page that `ToolPage.*.css` is the LAST stylesheet link
   and that `<input type="file" id="file" …>` has no `multiple="false"`:
   `grep -o '<link rel="stylesheet"[^>]*>' dist/tools/bpm-detector/index.html` and
   `grep -c 'multiple="' -r dist/tools | grep -v ':0'` (expect no lines).
2. **Stylesheet order is import-position dependent.** A tool component with more than 8 imports
   before its `<style>`, or a new import placed before `AgentBlock` in `ToolPage.astro`, can flip it
   again. Noted in CLAUDE.md and in the AI-NOTE.
3. **Rebase with `fix-tool-failures`.** That branch edits `src/lib/*.ts` logic; this one touched
   `src/lib/strings.ts` (additions at the end), `tools/index.ts` (addition at the end), `tools.ts`
   and `tool-edits.ts` (two optional fields on 7 entries), new `tool-dom.ts`. If that branch edits
   a component's client script, the conflict is in the import lines and the removed helper lines.
4. **No browser walk was done by this run** (superseded: the max-level review walked about 50 tools in Chrome on main and on the branch, see "Third review"). The client changes are moves of identical code, type-checked, but
   nothing was run in Chrome. Walk at least one `mountTool` tool (fade-video), one hand-wired
   (video-speed), one multi-file (merge-videos) and bpm-detector on the preview before deploy.
5. Nothing was deployed, merged or pushed to main. `superduper-tools` was not touched.

## /simplify pass (after the report above)

Four read-only reviews of `main...HEAD` (reuse, simplification, efficiency, altitude). Efficiency
found nothing measurable. Applied, none of it changes rendered HTML or CSS:

- SceneDetector and VideoSplitter still had their own copy of the status function: now `showStatus`.
- `hideStatus()` in `lib/tool-dom.ts` replaces 31 `statusEl.hidden = true`; 23 components no longer
  keep a `statusEl` constant just for that.
- `baseName(name, fallback)`: 20 call sites wrote `baseName(x) || 'video'`.
- `showStatus` is typed as the shell's `StatusFn`, so it cannot drift from `mountTool`'s status.
- `Tool.starts` is `'file' | 'none'`, the same words as `data-wait`; ToolPage reads `base.starts ?? 'run'`.
- `ToolDrop`: one input with `multiple={multiple ? '' : undefined}` (Astro renders `''` as the bare
  attribute, `undefined` as none: `astro/dist/runtime/server/render/util.js`), and a `video` prop,
  so four tools no longer import CHROME for one label.
- Test: every key of `appAfterBy` is a tool that exists.

Checks after it: `astro check` 0 errors, 70 hints; 46 files, 258 tests at that commit. Not built at that point (built later by the reviews, see below).

Skipped, with the reason:

- **Delete the tool CSS rules that duplicate or lose to ToolPage** (CutSection `input[type=text]`,
  SceneDetector `.tool select` / `.fps select`, VideoSplitter `.tool select`, BpmDetector `select`).
  This is the deeper fix for the stylesheet-order fragility: with them gone no tool depends on link
  order. It changes CSS bytes and needs a computed-style look at four pages in a browser. Note
  SceneDetector's `.fps select` loses to ToolPage on main, so its fps select renders full size while
  BpmDetector's renders compact: restoring the compact size is a product decision.
- **VideoToFrames onto `ToolStrings`**: its `#words` span uses `data-strings`; the attribute name in
  the HTML would change. It also uses the package's `Dropzone.astro`, the second dropzone contract.
- **`messageOf` instead of ~30 inline `error instanceof Error ? …`**: changes the text shown for a
  lost file (to the better), so it is a behaviour change for the parallel agent's topic.
- **`fill` instead of ~114 `.replace('{k}', v)`**, the recorders' text-only `status`, moving
  `appAfterBy` onto `Tool`/`ToolTranslation` (18 strings, content migration), exporting a
  standalone status line from superduper-tools (package change).

## Second /code-review high (on HEAD `deb1831`) and what it settled

The reviewer rebuilt HEAD (422 pages) and walked tools in a browser, so the open point above
("Not rebuilt after `415c5ca`") is closed:

- `ToolPage.*.css` is the last stylesheet link on every `/tools/*` and `/<lang>/tools/*` page;
  no `multiple="false"`; multi-file inputs keep `multiple`.
- Files it saved from the tools, measured here with ffprobe from a 3.0 s 320x240 clip: fade 3.03 s,
  speed 2x 1.55 s, loop x3 9.03 s, boomerang 11.8 s, resize 9:16 134x240, video-to-mp3 3.03 s MP3,
  merge of two 5.04 s. No correctness bugs; three nits.

Done about the nits:

1. The stylesheet order had no automatic check. `scripts/check-links.mjs` (run by `npm run deploy`
   after the build) now refuses a build where ToolPage.css is not the last stylesheet on a tool page
   or a file input has `multiple="…"`. Known-answer run of the same two rules: baseline build 0 and 0
   of 339 tool pages, the reviewer's HEAD build 0 and 0, the build with the two regressions 230 and 314.
2. This report is committed although `_work` is gitignored: the run's brief asked for it. Drop the
   file when merging if it should not live on main.
3. `ToolDrop` falls back to «Choose a file» also for a `multiple` input without a `label`: left, every
   locale passes its own label today.

Left behind by that review and not removable from this session (a safety check refuses the delete):
`.playwright-mcp/` in the worktree (22 downloaded test outputs, 4.6 MB, untracked). Its two static
servers on ports 4391 and 4392 were stopped.

## Final state (2 Dec 2026, branch waits for merge)

Last change: the one review finding still open, the `ToolDrop` label fallback (raised by both
reviews). The fallback stays; `tool-structure.test.ts` now fails when a dropzone label taken from a
tool's words (`label={words.pick}`) is missing in any language of that tool. Mutation: removing
`pick` from the Turkish line of SplitScreen turns it red («SplitScreen.astro tr: no pick»);
reverted by copy, sha256 equal.

| Check | Baseline (69c3803) | Final |
|---|---|---|
| `astro check` | 0 errors, 0 warnings, 70 hints | 0 errors, 0 warnings, 70 hints |
| `vitest run` | 44 files, 246 tests | 46 files, 259 tests |
| `astro build` | 422 pages | 422 pages (the reviewer's build of `deb1831`; nothing rendered changed since: a deploy check and tests) |
| Tool pages, deploy check rules | 0 of 339 wrong | 0 of 339 wrong |

Every review finding is either applied or listed under "Left" / "Skipped" with its reason. A
second review the owner started without a level was still walking tools when its two static servers
were stopped; if it reported, its findings are not in this report.

Before merge: rebase on main (and on `fix-tool-failures` if it landed), `npm run build`,
`npm run check:links`. Not merged, not deployed. `.playwright-mcp/` (untracked browser downloads of
the review) and the session scratchpad are left for the owner to delete.

## Third review (max level, started by the owner without a level) and the last commit

It built main and HEAD, masked asset hashes and compared: the HTML and CSS of every page match main,
including stylesheet order, `data-wait` and `multiple`. About 50 tools behaved the same in Chrome on
both builds. No regression. Applied from its findings on this branch's own code:

- `toolWords()` throws at load when `#words` is missing, as the inline parse on main did and as
  `toolStrings()` does (raised by all three reviews; the lenient `{}` is gone).
- `showStatus` now really matches the shell's status: fraction clamped to 0..1, a missing element
  skipped. The comment said "cannot drift" while only the signature was shared.
- `tool-dom.test.ts`: 8 tests. The review found 5 of 6 mutants of `tool-dom.ts` surviving; now 6 of 6
  die (truthiness instead of `!== undefined`, the bar guard dropped, `hideStatus` showing, the
  `isError` default removed, `Math.round` removed, the clamp removed). Mutants applied to the file
  and reverted by copy, sha256 equal.
- `scripts/check-links.mjs`: link tags are read in any attribute order, the rule fails when it
  examined zero tool pages, and the last line prints how many it checked. Known-answer runs of its
  local rules: main build and HEAD build pass with 339 tool pages; stubs with ToolPage.css first
  (`href` before `rel`), with no ToolPage stylesheet, and with `multiple="false"` each exit 1.
- CLAUDE.md: the dated count is gone from the rule (that file holds rules, not measurements).

Pre-existing bugs it measured, identical on main, NOT fixed here (each changes behaviour; for the
owner or the `fix-tool-failures` session):

1. `TapTempo.astro:57`: the window keydown handler turns Enter/Space into a tap for any target but
   an input, so «Start over» and links cannot be activated from the keyboard.
2. `AutoSubtitles.astro:115`: picking a new file keeps the old cues and the result buttons; the old
   captions download under the new file's name.
3. `MergeVideos.astro:107`, `AudioJoiner.astro:112`, `PhotosToVideo.astro:118`: the file inputs are
   never cleared, so removing a file and picking the same one again adds nothing.
4. `VideoInfo.astro:99`: a failed open leaves the previous file's table on screen and the `err`
   style stuck on the next message.
5. Status bar: a finished run's 100% stays under the next file's «Reading…» (hand-wired tools and
   `mountTool` alike), until the next run starts at 0.

### Final checks (HEAD of the branch)

| Check | Baseline (69c3803) | Final |
|---|---|---|
| `astro check` | 0 errors, 0 warnings, 70 hints | 0 errors, 0 warnings, 70 hints |
| `vitest run` | 44 files, 246 tests | 46 files, 263 tests |
| `astro build` | 422 pages | 422 pages, HTML and CSS equal to main (the review's build of `a2459f4`; the commit after it changes two client helpers, a deploy script and tests) |

This section replaces the numbers in "Final state" above.

## Bug fixes on top of the refactor (owner asked: «чини самое важное»)

Four of the five pre-existing bugs listed above, fixed in the components. These are behaviour
changes, unlike everything before them on this branch.

| Bug | Fix | Checked |
|---|---|---|
| TapTempo: Enter/Space on a focused button or link was a tap | The key is a tap only on the page itself or on the tap button | Browser: two Space taps → «taps: 2»; Enter on «Start over» → counter empty; Space + Enter on the tap button → «taps: 2»; Enter on the link → `/tools/bpm-detector/` |
| MergeVideos, AudioJoiner, PhotosToVideo: the same file could not be picked again after removing it | Every file input is cleared after its pick (the list is copied first) | Browser: after a pick `input.value` is `''` on all three; merge: pick → 1 item, remove → 0, same file → 1 |
| VideoInfo: a failed open left the previous table and a stuck error style | On failure the table is cleared and hidden; the status goes through `showStatus` / `hideStatus` | Browser: good file → 17 rows; broken file → table hidden, 0 rows, error style; good file again → 17 rows, no error style |
| AutoSubtitles: captions of file A downloaded under file B's name | The download name follows the file the cues were made from; a run keeps its own file if another is picked meanwhile | **Not run in a browser** (needs the Whisper model download); read and type-checked only |

Not fixed: the progress bar keeping 100% under the next file's «Reading…». Cosmetic, and the same
in `mountTool` (package).

Checks: `astro check` 0 errors, 70 hints; 46 files, 263 tests; build 422 pages; the deploy check's
local rules pass on it (339 tool pages load ToolPage.css last). Browser: Playwright against a
static server over that build, fixtures made with ffmpeg; no page errors. The server was stopped
and `dist` removed afterwards.

## 2 Dec, after the owner's «пуш и деплой, аналитику проверь»

Rebased onto origin/main (`58f892c`: picked files are read in `slice().arrayBuffer()` pieces).

Analytics, life2film web tools, 7 days (`tool_failed` by reason, bots excluded):

- `TypeError: network error`, Chrome on Android, about 60 events over ten tools (auto-montage 14,
  reverse 9, boomerang 7, cut-part 4, …). The fix is `dcd6ea8` on main, now under this branch.
- resize-video: 11 files, 8 runs, 0 saved, 0 failures. Cause: 720p was preselected and the tool
  refuses to scale up, silently for analytics. Fixed: after a pick only sizes smaller than the
  source are offered, the largest of them is selected, and a refusal is sent as `tool_failed`
  (`not_smaller`). Core `src/lib/resize-pick.ts` with tests. Browser: 1280x720 → 854 selected,
  saved file measured 854x480 by ffprobe; 640x360 → button disabled with the message.
- Not fixed: crop-video on Firefox/Android (`undecodable_source_codec`, 6 events, one visitor);
  audio-to-video «Importing a module script failed» on Safari iOS (4 events on 2 Dec, looks like a
  page kept open across a deploy, not confirmed); AVI files (8 events, the message already says so).

Checks: `astro check` 0 errors, 70 hints; 271 tests; build 422 pages; 339 tool pages pass the local deploy rules.

## Second pass (2 Dec, evening): hand-wired tools onto `mountTool`

The first item of "Left". Three subagents, one group of components each, no shared files.

| Commit | What |
|---|---|
| `4a4339c` | LoopVideo, VideoSpeed, ReverseVideo, VolumeBooster, RemoveAudio, ChangeKey on `mountTool` |
| `4a13772` | RotateVideo, CropVideo, ResizeVideo, CutSection, VideoFilters on `mountTool` |
| `2ec1041` | AudioCutter, VideoToGif, AddMusic on `mountTool` |
| next | `/code-review high` finding: a probe is tied to the file it was made from (five tools) |

14 of the 17 moved; 27 components are on the shell now, 24 are not. `src/components/tools` is
7677 lines (8541 at the baseline). Only `<script>` blocks changed; markup and frontmatter did not.

Not moved, with the reason: **AddTextToVideo** (a click without a file shows «Choose a video and
type the text», `mountTool` stays silent; it also skips non-video files in a multi-file pick),
**AudioToVideo** and **AddLogo** (the main dropzone takes both the main file and the picture, and
the button without files shows the `need` text).

Verification: a Playwright walk of all 17 pages on prod (`b0c99fa`) and on the build, five steps
each: Run with no file, pick a good file, Run, Run again, drop a broken file and Run. Compared:
status text, error style, button state, bar width, download names, and each saved file by size
and ffprobe (streams, frame counts, duration). 15 output files equal byte for byte in size and in
ffprobe. Status differences, all in the last step and all intended:

- remove-audio, rotate, crop: after a broken file, Run does nothing and the read error stays;
  prod ran the broken file with the previous file's probe and showed «Could not … — Input has an
  unsupported or unrecognizable format.» (and sent a second `tool_failed`, stage `run`).
- video-to-gif: prod drew from the previous file's released source («Failed to set the
  'currentTime' property…»); now the read error stays.

Known differences not visible in that walk:
- Run-time errors go through the shell's `messageOf`: NotReadableError, NotFoundError and
  «network error» show its long English «The browser could not read that file…» inside the
  localized `failed` line. The text lives in superduper-tools; translating it is a change there.
- On an early return from `run` (nothing to cut, same size, no music) the button is disabled for
  one tick.

Review findings not applied: resize's Run button can be re-enabled by the shell when a too-small
file is picked during a run (the guard in `run` still refuses); Run is silent after a failed
probe in rotate/crop (as before for a first file); preview object URLs are not revoked in
VideoFilters, AudioCutter, CropVideo (pre-existing); the shell does not clear the file input, so
re-picking the same file after a failure does nothing (pre-existing, package).

Checks at the end: `astro check` 0 errors, 70 hints; 271 tests; build 422 pages; 339 tool pages
pass the deploy check's local rules. Not merged to main, not deployed.

Left after this pass: the three tools above, the multi-file tools and recorders (do not fit
`mountTool` as it is), client scripts over 150 lines, `encodeDetailed` (222 lines), the losing
CSS rules in CutSection / SceneDetector / VideoSplitter / BpmDetector.

Finish (2 Dec): rebased on main `33dc485` without conflicts; `astro check` 0 errors, 70 hints; 48 files, 281 tests; build 422 pages; merged to main by fast-forward. Not deployed.
