import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { dev, version } from '$app/env';
import { apexRedirect, strayQueryRedirect } from '#lib/server/canonical.ts';
import { edgeCache } from '#lib/server/edge-cache.ts';
import { describeError } from '#lib/server/errors.ts';
import { uncachedErrors } from '#lib/server/http.ts';
import { legacyRedirect } from '#lib/server/legacy.ts';
import { withSecurityHeaders } from '#lib/server/security.ts';
import { withSocialTags } from '#lib/server/social.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const apex = apexRedirect(event.url);
	if (apex) return apex;
	const target = legacyRedirect(event.url.pathname);
	if (target) {
		return withSecurityHeaders(new Response(null, { status: 308, headers: { location: target } }));
	}
	const stray = strayQueryRedirect(event.request.method, event.route.id, event.url);
	if (stray) return withSecurityHeaders(stray);
	const render = async () => {
		const response = await resolve(event, {
			transformPageChunk: ({ html }) => withSocialTags(html, event.url)
		});
		return withSecurityHeaders(uncachedErrors(response));
	};
	return edgeCache(event.request, render, { store: dev ? null : edgeStore(), version });
};

function edgeStore() {
	return globalThis.caches?.default ?? null;
}

export const handleError: HandleServerError = (input) => {
	if (input.kind !== 'unknown') return;
	const { method } = input.event.request;
	const route = input.event.route.id ?? 'unmatched route';
	console.error(`${method} ${route} failed: ${describeError(input.error)}`);
};
