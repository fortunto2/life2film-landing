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
    /** What the app does for this article's reader: the card at the end says «Life2Film for iPhone <app>». */
    app: z.string().optional(),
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
    /** The app offer right under the headline; only a guide that sets it shows one. */
    appLead: z.object({ title: z.string(), text: z.string(), button: z.string(), href: z.url() }).optional(),
  }),
});

export const collections = { blog, guides };
