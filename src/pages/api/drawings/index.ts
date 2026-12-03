import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { verifyAccessRequest } from '../../../lib/access';
import {
	insertDrawing,
	listDrawings,
	makeUniqueSlug,
	slugify,
	type Drawing,
} from '../../../lib/drawings';
import { scrubGifBytes } from '../../../lib/gif-scrub';

export const prerender = false;

const MAX_GIF_BYTES = 25 * 1024 * 1024; // 25 MB

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}

export const GET: APIRoute = async ({ request }) => {
	const user = await verifyAccessRequest(request);
	if (!user) {
		return jsonResponse({ error: 'Access denied' }, 403);
	}

	const drawings = await listDrawings(env.DRAWINGS_DB);
	return jsonResponse({ drawings });
};

export const POST: APIRoute = async ({ request }) => {
	const user = await verifyAccessRequest(request);
	if (!user) {
		return jsonResponse({ error: 'Access denied' }, 403);
	}

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return jsonResponse({ error: 'Expected multipart/form-data upload.' }, 400);
	}

	const file = formData.get('file');
	const author = String(formData.get('author') ?? '').trim();
	const title = String(formData.get('title') ?? '').trim();
	const alt = String(formData.get('alt') ?? '').trim();

	if (!author) {
		return jsonResponse({ error: 'Artist first name is required.' }, 400);
	}
	if (author.length > 40) {
		return jsonResponse({ error: 'Artist first name must be 40 characters or fewer.' }, 400);
	}
	if (title.length > 80) {
		return jsonResponse({ error: 'Title must be 80 characters or fewer.' }, 400);
	}
	if (alt.length > 200) {
		return jsonResponse({ error: 'Alt text must be 200 characters or fewer.' }, 400);
	}
	if (!(file instanceof File) || file.size === 0) {
		return jsonResponse({ error: 'Please attach a GIF file.' }, 400);
	}
	if (file.size > MAX_GIF_BYTES) {
		return jsonResponse({ error: 'GIF must be 25 MB or smaller.' }, 400);
	}

	const rawBytes = new Uint8Array(await file.arrayBuffer());
	let cleanBytes: Uint8Array;
	try {
		cleanBytes = scrubGifBytes(rawBytes);
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Invalid GIF file.';
		return jsonResponse({ error: message }, 400);
	}

	const fileStem = file.name.replace(/\.gif$/i, '');
	const baseSlug =
		slugify(title ? `${author}-${title}` : `${author}-${fileStem}`) ||
		slugify(author) ||
		'drawing';
	const id = await makeUniqueSlug(env.DRAWINGS_DB, baseSlug);
	const key = `${id}.gif`;

	await env.DRAWINGS_BUCKET.put(key, cleanBytes, {
		httpMetadata: {
			contentType: 'image/gif',
		},
	});

	const drawing: Drawing = {
		id,
		author,
		file: key,
		title: title || null,
		alt: alt || null,
		created_at: Date.now(),
	};

	try {
		await insertDrawing(env.DRAWINGS_DB, drawing);
	} catch (err) {
		// Clean up R2 object if D1 insert fails
		await env.DRAWINGS_BUCKET.delete(key).catch(() => {});
		const message = err instanceof Error ? err.message : 'Failed to save drawing record.';
		return jsonResponse({ error: message }, 500);
	}

	return jsonResponse(
		{
			drawing,
			scrubbedBytes: Math.max(0, rawBytes.length - cleanBytes.length),
		},
		201,
	);
};
