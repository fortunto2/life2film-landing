# Brief: the home as a film, and its 30 s promo

Status: concept, waiting for Rustam's word (7 Dec 2026). Canvas: life2film.com · design, page
**Concepts** (https://claude.ai/artifact/NrXab2LZBrGpFZLphApXhA), artboard "cinematic slides".

## The home page

- Like the old life2film.com (v1): the page is a film, not a document. 5-6 full-screen slides
  (100vh, scroll-snap), each with ONE goal in the centre; a muted looping video behind each slide;
  scrolling feels like turning frames of a strip of film.
- Only the home is cinematic. Header, footer, tools, guides and blog keep the current site layout.
- Slides (draft): hero + promo, spin the year, say what you want, watch it back, privacy, get it.
- Background videos: Rustam's old Life2Film films if found; a gradient placeholder until then.
- Mobile: the same slides, text above, promo full width. Reduced motion: stills, no autoplay.

## The promo film (9:16, ~30 s, slot in slide 01)

- More cinematic than the tool shorts: built on the old Life2Film film(s) plus new material.
- New material: screen recordings from Rustam's iPhone of the real workflow (wheel spin to a trip;
  typing "Two minutes, keep the beach"; the cut playing; asking for a re-cut), mixed with motion
  graphics on the brand book's colours.
- Reference for the grain and tone: Anthropic's brand film
  (https://recent.design/i/jktxo7i-anthropic-brand-film, source https://x.com/AnthropicAI/status/2123431689934291083):
  real-life vignettes, typographic, dark; film texture, not a UI demo.
- Pipeline: the tool-promo factory (`video/factory`, docs/tool-films-factory.md) + `/solo:html-video`
  for the motion parts.

## Tools worth trying for it (recent.design/skills, 7 Dec 2026)

Agent skills, installed from skills.sh / GitHub; licences per repo, not checked yet.

- `emilkowalski/apple-design`: Apple-style fluid motion on the web (the slide transitions).
- `emilkowalski/animation-vocabulary`, `emilkowalski/review-animations`: name and review motion.
- `pbakaus/impeccable` (quieter, distill, critique, polish): a pass over the finished page.
- `emilkowalski/prototype`: divergent directions, for more concepts on the canvas.
- `jakubkrehel/make-interfaces-feel-better`: detail polish.

## Open

- [ ] Rustam: yes/no to the cinematic home (canvas, page Concepts)
- [ ] Rustam: 4 iPhone screen recordings, 5-10 s each (list above), into `video/`
- [ ] Rustam: the old Life2Film films for backgrounds, if they can be found
- [ ] Mobile artboard of the concept, after the yes
