import { describe, expect, it } from 'vitest';
import { createCache } from '#lib/server/cache.ts';
import type { EdgeStore } from '#lib/server/edge-cache.ts';
import { edgeCacheStore } from '#lib/server/edge-store.ts';

function fakeEdge() {
	const saved = new Map<string, { text: string; control: string | null }>();
	const edge: EdgeStore = {
		async match(request) {
			const hit = saved.get(request.url);
			return hit ? new Response(hit.text) : undefined;
		},
		async put(request, response) {
			saved.set(request.url, {
				text: await response.text(),
				control: response.headers.get('cache-control')
			});
		}
	};
	return { edge, saved };
}

describe('edge cache store', () => {
	it('reads back an entry and keeps it for the given time', async () => {
		const { edge, saved } = fakeEdge();
		const store = edgeCacheStore(edge);
		const entry = { body: { a: [1] }, lastModified: null, fetchedAt: 5 };
		expect(await store.get('ftc:2026:x?page=1')).toBeNull();
		await store.set('ftc:2026:x?page=1', entry, 90.2);
		expect(await store.get('ftc:2026:x?page=1')).toEqual(entry);
		expect(await store.get('ftc:2026:x?page=2')).toBeNull();
		expect([...saved.values()][0].control).toBe('public, max-age=91');
	});

	it('saves a second instance from fetching again', async () => {
		const { edge } = fakeEdge();
		let fetches = 0;
		const load = () =>
			createCache({ store: edgeCacheStore(edge), background: () => {} }).get(
				'season',
				{ ttl: 3600, maxStale: 3600 },
				async () => ({ status: 'ok', body: ++fetches })
			);
		expect((await load()).body).toBe(1);
		expect((await load()).body).toBe(1);
		expect(fetches).toBe(1);
	});
});
