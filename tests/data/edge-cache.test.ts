import { describe, expect, it, vi } from 'vitest';
import {
	browserCacheControl,
	cacheableRequest,
	cacheKey,
	edgeCache,
	edgePolicy,
	freshness,
	storablePolicy,
	type EdgeStore
} from '#lib/server/edge-cache.ts';
import { CACHE_CONTROL } from '#lib/server/http.ts';

const ORIGIN = 'https://pitstop.example';

function memoryStore() {
	const entries = new Map<string, Response>();
	const store: EdgeStore = {
		async match(request) {
			return entries.get(request.url)?.clone();
		},
		async put(request, response) {
			entries.set(request.url, new Response(await response.arrayBuffer(), response));
		}
	};
	return { store, entries };
}

function page(body: string, cacheControl: string = CACHE_CONTROL.live, init: ResponseInit = {}) {
	const headers = new Headers(init.headers);
	headers.set('cache-control', cacheControl);
	headers.set('content-type', 'text/html');
	return new Response(body, { ...init, headers });
}

function harness(start = 1_000_000) {
	let clock = start;
	const tasks: Promise<unknown>[] = [];
	const memory = memoryStore();
	const options = {
		store: memory.store,
		version: 'v1',
		now: () => clock,
		background: (task: Promise<unknown>) => void tasks.push(task)
	};
	return {
		...memory,
		options,
		advance: (seconds: number) => (clock += seconds * 1000),
		settle: () => Promise.all(tasks.splice(0))
	};
}

describe('edgePolicy', () => {
	it('reads s-maxage and stale-while-revalidate from every shared preset', () => {
		expect(edgePolicy(CACHE_CONTROL.live)).toEqual({ fresh: 30, stale: 300 });
		expect(edgePolicy(CACHE_CONTROL.finished)).toEqual({ fresh: 86400, stale: 604800 });
		expect(edgePolicy(CACHE_CONTROL.badge)).toEqual({ fresh: 3600, stale: 86400 });
		expect(edgePolicy(CACHE_CONTROL.missing)).toEqual({ fresh: 60, stale: 0 });
	});

	it('refuses responses that must not sit in a shared cache', () => {
		expect(edgePolicy(CACHE_CONTROL.none)).toBeNull();
		expect(edgePolicy(null)).toBeNull();
		expect(edgePolicy('public, max-age=600')).toBeNull();
		expect(edgePolicy('s-maxage=60')).toBeNull();
		expect(edgePolicy('private, s-maxage=60')).toBeNull();
		expect(edgePolicy('public, no-cache, s-maxage=60')).toBeNull();
		expect(edgePolicy('public, s-maxage=0')).toBeNull();
	});
});

describe('cacheableRequest', () => {
	it('allows plain GETs for pages, data and public APIs', () => {
		for (const path of ['/', '/events/CNSHQ2', '/events/CNSHQ2/__data.json', '/api/events']) {
			expect(cacheableRequest(new Request(ORIGIN + path)), path).toBe(true);
		}
	});

	it('skips writes, credentials, workspaces and app internals', () => {
		expect(cacheableRequest(new Request(ORIGIN + '/', { method: 'POST' }))).toBe(false);
		expect(cacheableRequest(new Request(ORIGIN + '/', { method: 'HEAD' }))).toBe(false);
		expect(
			cacheableRequest(new Request(ORIGIN + '/', { headers: { authorization: 'Bearer x' } }))
		).toBe(false);
		for (const path of ['/api/workspace', '/api/workspace/ABC123', '/w', '/w/ABC123/picklist']) {
			expect(cacheableRequest(new Request(ORIGIN + path)), path).toBe(false);
		}
		expect(cacheableRequest(new Request(ORIGIN + '/_app/remote/abc/query'))).toBe(false);
		expect(cacheableRequest(new Request(ORIGIN + '/workshop'))).toBe(true);
	});
});

describe('storablePolicy', () => {
	it('stores successful and not found responses with a shared policy', () => {
		expect(storablePolicy(page('ok'))).toEqual({ fresh: 30, stale: 300 });
		expect(storablePolicy(page('gone', CACHE_CONTROL.missing, { status: 404 }))).toEqual({
			fresh: 60,
			stale: 0
		});
	});

	it('never stores cookies, errors, vary splits or uncached responses', () => {
		const cookie = page('ok', CACHE_CONTROL.live, { headers: { 'set-cookie': 'a=1' } });
		expect(storablePolicy(cookie)).toBeNull();
		expect(storablePolicy(page('down', CACHE_CONTROL.live, { status: 503 }))).toBeNull();
		expect(storablePolicy(page('ok', CACHE_CONTROL.none))).toBeNull();
		expect(
			storablePolicy(page('ok', CACHE_CONTROL.live, { headers: { vary: 'Accept' } }))
		).toBeNull();
		expect(
			storablePolicy(page('ok', CACHE_CONTROL.live, { headers: { vary: 'Accept-Encoding' } }))
		).not.toBeNull();
	});
});

describe('freshness', () => {
	it('is fresh, then stale while revalidating, then expired', () => {
		const policy = { fresh: 30, stale: 300 };
		expect(freshness(0, policy)).toBe('fresh');
		expect(freshness(29, policy)).toBe('fresh');
		expect(freshness(30, policy)).toBe('stale');
		expect(freshness(329, policy)).toBe('stale');
		expect(freshness(330, policy)).toBe('expired');
		expect(freshness(60, { fresh: 60, stale: 0 })).toBe('expired');
	});
});

describe('browserCacheControl', () => {
	it('keeps shared cache directives away from browsers', () => {
		expect(browserCacheControl(CACHE_CONTROL.live)).toBe('public');
		expect(browserCacheControl(CACHE_CONTROL.badge)).toBe('public, max-age=3600');
		expect(browserCacheControl(CACHE_CONTROL.none)).toBe('no-store');
	});
});

describe('cacheKey', () => {
	it('splits builds and keeps the canonical query', () => {
		const url = new URL(ORIGIN + '/19666/tv?replay=1&event=CNSHQ2&at=Q20');
		expect(cacheKey(url, 'v1').url).toBe(ORIGIN + '/v1/19666/tv?replay=1&event=CNSHQ2&at=Q20');
		expect(cacheKey(url, 'v2').url).not.toBe(cacheKey(url, 'v1').url);
	});
});

describe('edgeCache', () => {
	const request = () => new Request(ORIGIN + '/events/CNSHQ2');

	it('renders a miss, stores it in the background and serves the next request as a hit', async () => {
		const edge = harness();
		const render = vi.fn(async () => page('first'));
		const miss = await edgeCache(request(), render, edge.options);
		expect(miss.headers.get('x-cache')).toBe('MISS');
		expect(miss.headers.get('cache-control')).toBe('public');
		expect(await miss.text()).toBe('first');
		await edge.settle();

		edge.advance(10);
		const hit = await edgeCache(request(), render, edge.options);
		expect(render).toHaveBeenCalledTimes(1);
		expect(hit.headers.get('x-cache')).toBe('HIT');
		expect(hit.headers.get('age')).toBe('10');
		expect(hit.headers.get('cache-control')).toBe('public');
		expect(hit.headers.get('x-edge-stored-at')).toBeNull();
		expect(await hit.text()).toBe('first');
	});

	it('serves stale copies while one background render refreshes the entry', async () => {
		const edge = harness();
		let version = 0;
		const render = vi.fn(async () => page(`v${++version}`));
		await (await edgeCache(request(), render, edge.options)).text();
		await edge.settle();

		edge.advance(45);
		const [first, second] = await Promise.all([
			edgeCache(request(), render, edge.options),
			edgeCache(request(), render, edge.options)
		]);
		expect(first.headers.get('x-cache')).toBe('STALE');
		expect(second.headers.get('x-cache')).toBe('STALE');
		expect(await first.text()).toBe('v1');
		await edge.settle();
		expect(render).toHaveBeenCalledTimes(2);

		const fresh = await edgeCache(request(), render, edge.options);
		expect(fresh.headers.get('x-cache')).toBe('HIT');
		expect(await fresh.text()).toBe('v2');
	});

	it('renders again once the stale window has passed', async () => {
		const edge = harness();
		const render = vi.fn(async () => page('again'));
		await (await edgeCache(request(), render, edge.options)).text();
		await edge.settle();
		edge.advance(331);
		const response = await edgeCache(request(), render, edge.options);
		expect(response.headers.get('x-cache')).toBe('MISS');
		expect(render).toHaveBeenCalledTimes(2);
	});

	it('keeps the stale copy when a refresh fails', async () => {
		const edge = harness();
		const render = vi
			.fn(async () => page('down', CACHE_CONTROL.none, { status: 503 }))
			.mockResolvedValueOnce(page('good'));
		await (await edgeCache(request(), render, edge.options)).text();
		await edge.settle();
		edge.advance(60);
		await (await edgeCache(request(), render, edge.options)).text();
		await edge.settle();
		const kept = await edgeCache(request(), render, edge.options);
		await edge.settle();
		expect(kept.headers.get('x-cache')).toBe('STALE');
		expect(await kept.text()).toBe('good');
		expect(render).toHaveBeenCalledTimes(3);
	});

	it('passes uncacheable responses through untouched and stores nothing', async () => {
		const edge = harness();
		const response = page('mine', CACHE_CONTROL.none);
		const result = await edgeCache(request(), async () => response, edge.options);
		await edge.settle();
		expect(result).toBe(response);
		expect(edge.entries.size).toBe(0);
	});

	it('never looks up workspace routes or runs without a store', async () => {
		const edge = harness();
		const match = vi.spyOn(edge.store, 'match');
		await edgeCache(new Request(ORIGIN + '/api/workspace/ABC123'), async () => page('x'), edge.options);
		expect(match).not.toHaveBeenCalled();
		const plain = page('dev');
		const result = await edgeCache(request(), async () => plain, { store: null, version: 'v1' });
		expect(result).toBe(plain);
	});
});
