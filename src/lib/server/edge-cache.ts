import { keepAlive } from '#lib/server/cache.ts';

export interface EdgePolicy {
	fresh: number;
	stale: number;
}

export interface EdgeStore {
	match(request: Request): Promise<Response | undefined>;
	put(request: Request, response: Response): Promise<void>;
}

export interface EdgeOptions {
	store: EdgeStore | null;
	version: string;
	now?: () => number;
	background?: (task: Promise<unknown>) => void;
}

export type Freshness = 'fresh' | 'stale' | 'expired';

const STORED_AT = 'x-edge-stored-at';
const ORIGINAL = 'x-edge-cache-control';
const STORABLE_STATUS = new Set([200, 301, 308, 404, 410]);
const FRESH_ROUTES = [/^\/api\/workspace(\/|$)/, /^\/w(\/|$)/, /^\/_app\//];
const SHARED_ONLY = new Set(['s-maxage', 'stale-while-revalidate', 'stale-if-error']);

function directives(cacheControl: string): Map<string, string> {
	const parsed = new Map<string, string>();
	for (const part of cacheControl.split(',')) {
		const [name, value = ''] = part.trim().split('=');
		if (name) parsed.set(name.toLowerCase(), value.trim());
	}
	return parsed;
}

function seconds(value: string | undefined): number {
	const parsed = Number(value);
	return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

export function edgePolicy(cacheControl: string | null): EdgePolicy | null {
	if (!cacheControl) return null;
	const parsed = directives(cacheControl);
	if (!parsed.has('public')) return null;
	if (['private', 'no-store', 'no-cache'].some((name) => parsed.has(name))) return null;
	const fresh = seconds(parsed.get('s-maxage'));
	if (fresh === 0) return null;
	return { fresh, stale: seconds(parsed.get('stale-while-revalidate')) };
}

export function cacheableRequest(request: Request): boolean {
	if (request.method !== 'GET' || request.headers.has('authorization')) return false;
	const { pathname } = new URL(request.url);
	return !FRESH_ROUTES.some((route) => route.test(pathname));
}

export function storablePolicy(response: Response): EdgePolicy | null {
	if (!STORABLE_STATUS.has(response.status) || response.headers.has('set-cookie')) return null;
	const vary = response.headers.get('vary');
	if (vary?.split(',').some((name) => name.trim().toLowerCase() !== 'accept-encoding')) {
		return null;
	}
	return edgePolicy(response.headers.get('cache-control'));
}

export function freshness(ageSeconds: number, policy: EdgePolicy): Freshness {
	if (ageSeconds < policy.fresh) return 'fresh';
	if (ageSeconds < policy.fresh + policy.stale) return 'stale';
	return 'expired';
}

export function browserCacheControl(cacheControl: string): string {
	return cacheControl
		.split(',')
		.map((part) => part.trim())
		.filter((part) => part && !SHARED_ONLY.has(part.split('=')[0].toLowerCase()))
		.join(', ');
}

export function cacheKey(url: URL, version: string): Request {
	return new Request(`${url.origin}/${encodeURIComponent(version)}${url.pathname}${url.search}`);
}

function withHeaders(response: Response, edit: (headers: Headers) => void): Response {
	const headers = new Headers(response.headers);
	edit(headers);
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
}

export function storedCopy(response: Response, policy: EdgePolicy, now: number): Response {
	const original = response.headers.get('cache-control') ?? '';
	return withHeaders(response, (headers) => {
		headers.set('cache-control', `public, max-age=${policy.fresh + policy.stale}`);
		headers.set(ORIGINAL, original);
		headers.set(STORED_AT, String(now));
	});
}

export function clientCopy(response: Response, status: string, age?: number): Response {
	const original = response.headers.get(ORIGINAL) ?? response.headers.get('cache-control') ?? '';
	return withHeaders(response, (headers) => {
		headers.set('cache-control', browserCacheControl(original));
		headers.delete(ORIGINAL);
		headers.delete(STORED_AT);
		headers.set('x-cache', status);
		if (age !== undefined) headers.set('age', String(age));
	});
}

function storedState(hit: Response, now: number) {
	const policy = edgePolicy(hit.headers.get(ORIGINAL));
	const storedAt = Number(hit.headers.get(STORED_AT));
	if (!policy || !Number.isFinite(storedAt)) return null;
	const age = Math.max(0, Math.floor((now - storedAt) / 1000));
	return { age, state: freshness(age, policy) };
}

const refreshing = new Set<string>();

export async function edgeCache(
	request: Request,
	render: () => Promise<Response>,
	options: EdgeOptions
): Promise<Response> {
	const { store } = options;
	if (!store || !cacheableRequest(request)) return render();
	const now = options.now ?? Date.now;
	const background = options.background ?? keepAlive;
	const key = cacheKey(new URL(request.url), options.version);

	const save = (response: Response, policy: EdgePolicy) =>
		store.put(key, storedCopy(response, policy, now()));

	const refresh = async () => {
		const fresh = await render();
		const policy = storablePolicy(fresh);
		if (policy) await save(fresh, policy);
		else await fresh.body?.cancel();
	};

	const hit = await store.match(key).catch(() => undefined);
	const stored = hit ? storedState(hit, now()) : null;
	if (hit && stored?.state === 'fresh') return clientCopy(hit, 'HIT', stored.age);
	if (hit && stored?.state === 'stale') {
		if (!refreshing.has(key.url)) {
			refreshing.add(key.url);
			background(refresh().finally(() => refreshing.delete(key.url)));
		}
		return clientCopy(hit, 'STALE', stored.age);
	}
	const response = await render();
	const policy = storablePolicy(response);
	if (!policy) return response;
	background(save(response.clone(), policy));
	return clientCopy(response, 'MISS');
}
