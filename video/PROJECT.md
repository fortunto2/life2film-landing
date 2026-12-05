---
slug: life2film-tool-demos
name: Life2Film tool demos
brief: ~30 s Shorts (and a 16:9 cut for the page) per free browser tool on life2film.com — the result first, the live tool working, the URL. Traffic from YouTube to the tool page.
format: "9:16 · 1080x1920 · 30 fps (16:9 cut for the page)"
---

# Life2Film tool demos

A SuperDuperAI Studio project folder (engine: `~/startups/active/superduperai-studio`, CLI `studio`).
One command per tool: `studio tool-demo video <slug>`; the copy (hook, voice lines, recording steps)
is in `briefs/<slug>.json`, everything else comes from the tool registry and the brand's look.

- Footage is synthetic (ffmpeg lavfi shots, `lib:music/beat-128`); never anyone's real photos.
- `out/` and `assets/*.mp4` stay out of git (rebuilt by the command); the served files are copied
  to `public/video/tools/`.
