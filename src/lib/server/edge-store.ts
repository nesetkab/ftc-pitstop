import type { CacheEntry, CacheStore } from '#lib/server/cache.ts';
import type { EdgeStore } from '#lib/server/edge-cache.ts';

const ORIGIN = 'https://www.ftcpitstop.com/__store/v1/';

function requestFor(key: string): Request {
	return new Request(ORIGIN + encodeURIComponent(key));
}

export function edgeCacheStore(edge: EdgeStore): CacheStore {
	return {
		async get(key) {
			const hit = await edge.match(requestFor(key));
			return hit ? ((await hit.json()) as CacheEntry) : null;
		},
		async set(key, entry, ttlSeconds) {
			await edge.put(
				requestFor(key),
				new Response(JSON.stringify(entry), {
					headers: {
						'content-type': 'application/json',
						'cache-control': `public, max-age=${Math.max(1, Math.ceil(ttlSeconds))}`
					}
				})
			);
		}
	};
}
