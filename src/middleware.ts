import { defineMiddleware } from 'astro:middleware';

const BASE_CSP =
	"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const UPLOAD_CSP =
	"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

export const onRequest = defineMiddleware(async (context, next) => {
	const response = await next();
	const { pathname } = context.url;

	// Media route manages its own headers and edge cache entries
	if (pathname.startsWith('/media/')) {
		return response;
	}

	const headers = new Headers(response.headers);
	headers.set('X-Robots-Tag', 'noindex, nofollow');
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

	const isEditorRoute = pathname === '/upload' || pathname.startsWith('/upload/') || pathname.startsWith('/api/');
	if (isEditorRoute) {
		headers.set('Cache-Control', 'no-store');
	} else if (!headers.has('Cache-Control')) {
		headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
	}

	if (!pathname.startsWith('/api/')) {
		headers.set('Content-Security-Policy', isEditorRoute ? UPLOAD_CSP : BASE_CSP);
	}

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
});
