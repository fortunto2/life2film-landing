---
name: life2film.com
version: alpha
extends: superduper-site-kit/design/DESIGN.md   # semantic colours, scales, motion, rules
colors:                     # dark in both schemes (unlayered :root in src/styles/global.css)
  surface: "#050506"
  surface-raised: "#0d0d10"
  line: "#1c1c22"
  fg: "#f2f2f4"
  fg-muted: "#8a8a95"
  accent: "#00f2e0"         # cyan: the next action and the selected state
  brand-blue: "#017aff"     # the logo gradient stops: gradient and hero only
  brand-pink: "#fa3fa5"
  brand-orange: "#ffa61d"
  brand-yellow: "#feff00"
typography:
  sans: Space Grotesk Variable   # self-hosted (Fontsource)
---

## Overview

The app's landing and its free browser tools: dark, cinematic, one cyan accent and the logo
gradient. Colour names, scales, motion and the do's and don'ts are the shared base in
`superduper-site-kit/design/`; this file names the brand. Values: `src/styles/global.css`.

## Colors

Write `var(--color-fg-muted)`, `var(--color-line)`, `var(--color-accent)` in CSS, or the matching
utilities (`text-fg-muted`, `border-line`) in markup; never a new hex. `--grad` is the logo gradient.

## Layout

Tailwind brings the theme and the utilities without its preflight: the base styles are the site's
own (Base.astro). New markup may use utilities on the shared scales.

## Guard

`npm run build` runs `scripts/design-gate.mjs` (the kit's /landing-gen gate) first. Google Analytics
is allowed there by name, with its reason; the site counter (superduper-analytics) is the primary one.
