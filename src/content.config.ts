import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    // A working tool card above the article: a post read by people who want the thing done
    // (GSC 8 Dec 2026: «beat cut» 180+ impressions, 0 clicks on cut-video-to-the-beat).
    tool: z.object({ href: z.string(), label: z.string(), line: z.string() }).optional(),
  }),
});

/*
 * Guides: one markdown file per locale and page, `src/content/guides/<lang>/<slug>.md`.
 * The id is `<lang>/<slug>`; the slug is the same in every locale so hreflang pairs line up.
 */
const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog, guides };
