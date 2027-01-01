import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const guide = defineCollection({
  loader: glob({ base: './src/guide', pattern: '*.md' }),
  schema: z.strictObject({
    title: z.string(),
    /** One sentence, for the list of pages and for search engines. */
    description: z.string(),
    /** The place in the list. */
    order: z.number(),
    /** The parts of the tool that help with this page. */
    tools: z.array(z.enum(['/find', '/check', '/programs', '/write', '/track', '/you'])),
  }),
})

export const collections = { guide }
