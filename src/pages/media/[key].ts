import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { env } from 'cloudflare:workers';

export const prerender = false;

const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
const NO_INDEX_HEADER = 'noindex, nofollow';

function buildDownloadFilename(author: string, title: string | undefined, fallbackFile: string): string {
	const slugify = (value: string) =>
		value
			.normalize('NFKD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '');

	const parts = [slugify(author), title ? slugify(title) : ''].filter(Boolean);
	if (parts.length === 0) {
		return fallbackFile;
	}
	return `${parts.join('-')}.gif`;
}

export const GET: APIRoute = async ({ params, request }) => {
	const key = params.key;
	if (!key || !/^[a-z0-9][a-z0-9._-]*\.gif$/i.test(key)) {
		return new Response('Not found', { status: 404 });
	}

	const drawings = await getCollection('drawings');
	const drawing = drawings.find((entry) => entry.data.file === key);
	if (!drawing) {
		return new Response('Not found', { status: 404 });
	}

	const url = new URL(request.url);
	const isPoster = url.searchParams.get('poster') === '1';
	const isDownload = url.searchParams.get('download') === '1';

	const cache = caches.default;
	const cacheKey = new Request(url.toString(), { method: 'GET' });
	const cached = await cache.match(cacheKey);
	if (cached) {
		return cached;
	}

	const object = await env.DRAWINGS_BUCKET.get(key);
	if (!object) {
		return new Response('Drawing not found in storage', { status: 404 });
	}

	let response: Response;

	if (isPoster && env.IMAGES) {
		try {
			const transformed = await env.IMAGES.input(object.body)
				.transform({
					anim: false,
					width: 720,
					fit: 'scale-down',
					metadata: 'none',
				})
				.output({
					format: 'image/webp',
					quality: 82,
				});

			const headers = new Headers(transformed.response().headers);
			headers.set('Cache-Control', IMMUTABLE_CACHE);
			headers.set('X-Robots-Tag', NO_INDEX_HEADER);
			headers.set('X-Content-Type-Options', 'nosniff');

			response = new Response(transformed.image(), {
				status: 200,
				headers,
			});
		} catch {
			// Fallback to original GIF if local runtime cannot transform
			const fallbackObject = await env.DRAWINGS_BUCKET.get(key);
			if (!fallbackObject) {
				return new Response('Drawing not found in storage', { status: 404 });
			}
			response = new Response(fallbackObject.body, {
				status: 200,
				headers: {
					'Content-Type': 'image/gif',
					'Cache-Control': IMMUTABLE_CACHE,
					'X-Robots-Tag': NO_INDEX_HEADER,
					'X-Content-Type-Options': 'nosniff',
				},
			});
		}
	} else {
		const headers = new Headers();
		headers.set('Content-Type', 'image/gif');
		headers.set('Cache-Control', IMMUTABLE_CACHE);
		headers.set('X-Robots-Tag', NO_INDEX_HEADER);
		headers.set('X-Content-Type-Options', 'nosniff');
		if (object.httpEtag) {
			headers.set('ETag', object.httpEtag);
		}
		if (isDownload) {
			const filename = buildDownloadFilename(
				drawing.data.author,
				drawing.data.title,
				drawing.data.file,
			);
			headers.set('Content-Disposition', `attachment; filename="${filename}"`);
		}

		response = new Response(object.body, {
			status: 200,
			headers,
		});
	}

	if (response.ok) {
		await cache.put(cacheKey, response.clone());
	}

	return response;
};
