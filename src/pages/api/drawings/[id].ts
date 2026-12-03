import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { verifyAccessRequest } from '../../../lib/access';
import { deleteDrawing, getDrawingById, updateDrawing } from '../../../lib/drawings';

export const prerender = false;

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}

async function purgeMediaCache(origin: string, file: string, suffixes: string[]): Promise<void> {
	const cache = caches.default;
	const encoded = encodeURIComponent(file);
	await Promise.all(
		suffixes.map((suffix) =>
			cache
				.delete(new Request(`${origin}/media/${encoded}${suffix}`, { method: 'GET' }))
				.catch(() => false),
		),
	);
}

export const PATCH: APIRoute = async ({ params, request }) => {
	const user = await verifyAccessRequest(request);
	if (!user) {
		return jsonResponse({ error: 'Access denied' }, 403);
	}

	const id = params.id?.trim();
	if (!id) {
		return jsonResponse({ error: 'Missing drawing id.' }, 400);
	}

	const existing = await getDrawingById(env.DRAWINGS_DB, id);
	if (!existing) {
		return jsonResponse({ error: 'Drawing not found.' }, 404);
	}

	let payload: { author?: unknown; title?: unknown; alt?: unknown };
	try {
		payload = await request.json();
	} catch {
		return jsonResponse({ error: 'Invalid JSON body.' }, 400);
	}

	const author = typeof payload.author === 'string' ? payload.author.trim() : '';
	const titleRaw = typeof payload.title === 'string' ? payload.title.trim() : '';
	const altRaw = typeof payload.alt === 'string' ? payload.alt.trim() : '';

	if (!author) {
		return jsonResponse({ error: 'Artist first name is required.' }, 400);
	}
	if (author.length > 40) {
		return jsonResponse({ error: 'Artist first name must be 40 characters or fewer.' }, 400);
	}
	if (titleRaw.length > 80) {
		return jsonResponse({ error: 'Title must be 80 characters or fewer.' }, 400);
	}
	if (altRaw.length > 200) {
		return jsonResponse({ error: 'Alt text must be 200 characters or fewer.' }, 400);
	}

	const title = titleRaw || null;
	const alt = altRaw || null;

	await updateDrawing(env.DRAWINGS_DB, id, { author, title, alt });

	const origin = new URL(request.url).origin;
	await purgeMediaCache(origin, existing.file, ['?download=1']);

	return jsonResponse({
		drawing: {
			...existing,
			author,
			title,
			alt,
		},
	});
};

export const DELETE: APIRoute = async ({ params, request }) => {
	const user = await verifyAccessRequest(request);
	if (!user) {
		return jsonResponse({ error: 'Access denied' }, 403);
	}

	const id = params.id?.trim();
	if (!id) {
		return jsonResponse({ error: 'Missing drawing id.' }, 400);
	}

	const deleted = await deleteDrawing(env.DRAWINGS_DB, id);
	if (!deleted) {
		return jsonResponse({ error: 'Drawing not found.' }, 404);
	}

	await env.DRAWINGS_BUCKET.delete(deleted.file);

	const origin = new URL(request.url).origin;
	await purgeMediaCache(origin, deleted.file, ['', '?poster=1', '?download=1']);

	return jsonResponse({ deleted });
};
