import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const drawings = defineCollection({
	loader: file('./src/data/drawings.json'),
	schema: z.object({
		id: z
			.string()
			.regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens only'),
		author: z.string().trim().min(1, 'First name is required').max(40),
		file: z
			.string()
			.regex(/^[a-z0-9][a-z0-9._-]*\.gif$/i, 'Must be a plain .gif filename'),
		title: z.string().trim().min(1).max(80).optional(),
		alt: z.string().trim().min(1).max(200).optional(),
	}),
});

export const collections = { drawings };
