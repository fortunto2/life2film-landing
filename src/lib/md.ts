import { createMarkdown } from 'superduper-site-kit/markdown';

/**
 * Articles (blog, guides) render through the kit's markdown, the same as superduperai.co and
 * rustman.org: code fences in the kit's code frame, headings with ids, internal links with the slash.
 * Rustam, 2026-12-11: one look for code on every site, so Astro's own markdown (its Shiki theme) is
 * no longer used for article bodies.
 */
export const md = createMarkdown();
