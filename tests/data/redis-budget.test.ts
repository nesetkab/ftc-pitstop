import { describe, expect, it } from 'vitest';
import { liveFeed } from '#lib/components/home/followed.ts';
import { eventSummary, teamSeason } from '#lib/components/team/fixtures.ts';
import { buildRecordDataset } from '#lib/components/records/records.ts';
import { createAdvancement } from '#lib/server/advancement.ts';
import { createAnalysis } from '#lib/server/analysis.ts';
import { loadBadgeFacts } from '#lib/server/badge/load.ts';
import { teamFeed } from '#lib/server/calendar/load.ts';
import { createCache, redisStore } from '#lib/server/cache.ts';
import { createLoaders, teamPolicy } from '#lib/server/event.ts';
import { createHome } from '#lib/server/home.ts';
import { createFtcClient } from '#lib/server/ftc/client.ts';
import { createFtcScoutClient } from '#lib/server/ftcscout.ts';
import { createNexusClient } from '#lib/server/nexus.ts';
import { createRegions } from '#lib/server/regions.ts';
import { createRosters } from '#lib/server/rosters.ts';
import { createStrength } from '#lib/server/strength.ts';
import type { EventSummary } from '#lib/types.ts';
import { createFakeRedis, type FakeRedis } from '#lib/workspace/fake-redis.ts';
import { bundleFor, seasonMatchesOf } from '../analysis/helpers.ts';
import { fixtureFetch, scoutSeasonList } from './helpers.ts';

const DAY_MS = 86_400_000;
const LIVE = Date.parse('2026-11-19T12:00:00Z');
const ARCHIVED = Date.parse('2026-12-10T12:00:00Z');
const earlier = seasonMatchesOf(await bundleFor('USAZGIQ'), 'USAZXXQ', '2026-11-07');

const scoutFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
	const body = JSON.parse(String(init?.body ?? '{}')) as {
		operationName?: string;
		variables?: { start?: string };
	};
	if (body.operationName === 'BannerHistory') {
		const empty = Object.fromEntries([2025, 2024, 2023].flatMap((year) => [[`e${year}`, []], [`a${year}`, []]]));
		return Response.json({ data: { teamByNumber: empty } });
	}
	if (body.variables?.start) return Response.json({ data: { eventsSearch: [] } });
	const list = scoutSeasonList('USAZGIQ', 'USAZCMP');
	const events = list.data.eventsSearch.map((event) => ({ ...event, regionCode: 'USAZ' }));
	return Response.json({ data: { eventsSearch: events } });
}) as typeof fetch;

function instance(redis: FakeRedis, clock: { now: number }) {
	const now = () => clock.now;
	const cache = createCache({
		store: redisStore(redis),
		onError: () => {},
		now,
		background: () => {}
	});
	const loaders = createLoaders({
		ftc: createFtcClient({
			username: 'tester',
			apiKey: 'not-a-real-key',
			fetch: fixtureFetch().fetch,
			sleep: async () => {}
		}),
		scout: createFtcScoutClient({ fetch: scoutFetch, sleep: async () => {} }),
		nexus: createNexusClient({ apiKey: undefined }),
		cache,
		now
	});
	const analysis = createAnalysis({
		loaders: {
			loadEventBundle: loaders.loadEventBundle,
			loadSeasonMatches: async () => ({
				matches: earlier,
				fetchedAt: clock.now,
				stale: false,
				missing: []
			})
		},
		cache,
		now,
		background: () => {}
	});
	const home = createHome({
		cache,
		loadTeamSeason: loaders.loadTeamSeason,
		loadSeasonRatingsWithin: analysis.loadSeasonRatingsWithin,
		loadSeasonModelWithin: async () => null,
		now
	});
	return {
		cache,
		loaders,
		analysis,
		home,
		eventPage: async (code: string) => {
			await Promise.all([loaders.loadEventBundle(code), analysis.loadEventAnalysisEntry(code)]);
		}
	};
}

async function commands(redis: FakeRedis, task: () => Promise<unknown>): Promise<string[]> {
	const before = redis.calls.length;
	await task();
	return redis.calls.slice(before);
}

const reads = (calls: string[]) => calls.filter((call) => call !== 'set');

describe('redis commands for an event page view', () => {
	it('reads in two batches plus the season summary when fresh and nothing once warm', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		const first = instance(redis, clock);
		const cold = await commands(redis, () => first.eventPage('USAZGIQ'));
		expect(reads(cold)).toEqual(['mget', 'mget', 'mget']);
		expect(await commands(redis, () => first.eventPage('USAZGIQ'))).toEqual([]);

		const second = instance(redis, clock);
		expect(await commands(redis, () => second.eventPage('USAZGIQ'))).toEqual(['mget', 'mget']);
	});

	it('does not read the event data for codes that do not exist', async () => {
		const redis = createFakeRedis(() => LIVE);
		const page = instance(redis, { now: LIVE });
		await page.eventPage('USAZGIQ');
		await page.eventPage('NOPE1').catch(() => null);
		expect(await commands(redis, () => page.eventPage('NOPE2').catch(() => null))).toEqual([]);
	});

	it('leaves events that ended weeks ago alone for days', async () => {
		const redis = createFakeRedis(() => ARCHIVED);
		const clock = { now: ARCHIVED };
		const page = instance(redis, clock);
		await page.eventPage('USAZGIQ');
		clock.now += 3 * DAY_MS;
		expect(await commands(redis, () => page.eventPage('USAZGIQ'))).toEqual([]);
	});
});

describe('redis commands for team scouting reports', () => {
	it('adds at most one batched read for season ratings and nothing once warm', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		const report = (page: ReturnType<typeof instance>) =>
			Promise.all([page.eventPage('USAZGIQ'), page.analysis.loadSeasonRatings()]);
		const first = instance(redis, clock);
		await report(first);
		expect(await commands(redis, () => report(first))).toEqual([]);
		const fresh = instance(redis, clock);
		const cold = reads(await commands(redis, () => report(fresh)));
		expect(cold.every((call) => call === 'mget')).toBe(true);
		expect(cold.length).toBeLessThanOrEqual(3);
	});
});

describe('redis commands for past banners', () => {
	it('reads past banners once per instance and keeps them for weeks', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		const history = (page: ReturnType<typeof instance>) =>
			page.loaders.loadBannerHistory(3747, 2023);
		const first = instance(redis, clock);
		expect(await history(first)).toEqual([]);
		clock.now += 20 * DAY_MS;
		expect(await commands(redis, () => history(first))).toEqual([]);
		expect(reads(await commands(redis, () => history(instance(redis, clock))))).toHaveLength(1);
		expect(await commands(redis, () => first.loaders.loadBannerHistory(3747, 2026))).toEqual([]);
	});
});

describe('redis commands for season matches', () => {
	it('reads every week in one batch', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).loaders.loadSeasonMatches();
		const fresh = instance(redis, clock);
		expect(await commands(redis, () => fresh.loaders.loadSeasonMatches())).toEqual(['mget']);
	});

	it('reads home regions in the same batch as the weeks', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).loaders.loadSeasonEvents();
		await instance(redis, clock).loaders.loadSeasonMatches();
		const team = { number: 26670, name: 'SCA Iron Eagles', city: 'Phoenix', state: 'AZ' };
		const home = { ...team, country: 'USA', region: 'USAZ' };
		const entry = { body: [home], lastModified: null, fetchedAt: LIVE };
		await redis.set('pitstop:cache:ftc:2026:teams:all:v2', JSON.stringify(entry), { ex: 86_400 });
		const away = earlier.map((match) => ({ ...match, region: 'USMT' }));
		const { loaders, cache } = instance(redis, clock);
		const analysis = createAnalysis({
			loaders: {
				loadEventBundle: loaders.loadEventBundle,
				loadSeasonTeams: loaders.loadSeasonTeams,
				loadSeasonEvents: loaders.loadSeasonEvents,
				loadSeasonMatches: async () => ({ ...(await loaders.loadSeasonMatches()), matches: away })
			},
			cache,
			now: () => clock.now,
			background: () => {}
		});
		let regions = new Map<number, string | null>();
		const calls = await commands(redis, async () => {
			const model = await analysis.loadSeasonModel();
			regions = new Map(model.ratings.teams.map((rating) => [rating.team, rating.region]));
		});
		expect(reads(calls)).toEqual(['mget']);
		expect(regions.get(26670)).toBe('USAZ');
		expect([...regions.values()].filter((region) => region === 'USMT')).not.toHaveLength(0);
	});
});

describe('redis commands for a filtered leaderboard', () => {
	it('reads season and event ratings in one batch and nothing once warm', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		const both = (page: ReturnType<typeof instance>) =>
			Promise.all([page.analysis.loadSeasonRatings(), page.analysis.loadSeasonEventRatings()]);
		const first = instance(redis, clock);
		await both(first);
		expect(await commands(redis, () => both(first))).toEqual([]);
		const fresh = instance(redis, clock);
		expect(await commands(redis, () => both(fresh))).toEqual(['mget']);
	});
});

describe('redis commands for the home page', () => {
	const today = [
		eventSummary({ code: 'USAZGIQ' }),
		eventSummary({ code: 'USAZXXQ', name: 'Nobody looked at this one' })
	];

	it('reads progress for every event today in one batch without fetching', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).eventPage('USAZGIQ');
		const fresh = instance(redis, clock);
		let progress: Awaited<ReturnType<typeof fresh.home.loadTodayProgress>> = {};
		const calls = await commands(redis, async () => {
			progress = await fresh.home.loadTodayProgress(today);
		});
		expect(calls).toEqual(['mget']);
		expect(Object.keys(progress)).toEqual(['USAZGIQ']);
		expect(await commands(redis, () => fresh.home.loadTodayProgress(today))).toEqual([]);
		clock.now += 90_000;
		expect(await commands(redis, () => fresh.home.loadTodayProgress(today))).toEqual([]);
		clock.now += 60_000;
		expect(await commands(redis, () => fresh.home.loadTodayProgress(today))).toEqual(['mget']);
	});

	it('reads the world record from the loaded season model without more commands', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		const fresh = instance(redis, clock);
		await fresh.analysis.loadSeasonModel();
		const home = createHome({
			cache: fresh.cache,
			loadTeamSeason: fresh.loaders.loadTeamSeason,
			loadSeasonRatingsWithin: fresh.analysis.loadSeasonRatingsWithin,
			loadSeasonModelWithin: fresh.analysis.loadSeasonModelWithin,
			now: () => clock.now
		});
		let record: Awaited<ReturnType<typeof home.loadWorldRecord>> = null;
		const calls = await commands(redis, async () => {
			record = await home.loadWorldRecord(1000);
		});
		expect(calls).toEqual([]);
		expect(record).toMatchObject({ event: 'USAZXXQ' });
	});

	it('reads all followed teams and their ratings in one batch', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).analysis.loadSeasonRatings();
		for (const [number, name] of [
			[26670, 'SCA Iron Eagles'],
			[3747, 'The Hive']
		] as const) {
			const entry = { body: teamSeason(number, name), lastModified: null, fetchedAt: LIVE };
			await redis.set(`pitstop:cache:scout:2026:team:${number}`, JSON.stringify(entry), {
				ex: 3600
			});
		}
		const fresh = instance(redis, clock);
		let teams: Awaited<ReturnType<typeof fresh.home.loadFollowed>> = [];
		const calls = await commands(redis, async () => {
			teams = await fresh.home.loadFollowed([26670, 3747]);
		});
		expect(calls).toEqual(['mget']);
		expect(teams.map((team) => [team.number, team.name, team.found])).toEqual([
			[26670, 'SCA Iron Eagles', true],
			[3747, 'The Hive', true]
		]);
		expect(await commands(redis, () => fresh.home.loadFollowed([26670, 3747]))).toEqual([]);
	});

	it('reads a live event for followed teams in two batches and nothing once warm', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).eventPage('USAZGIQ');
		const fresh = instance(redis, clock);
		const calls = await commands(redis, async () => {
			liveFeed(await fresh.loaders.loadEventBundle('USAZGIQ'), clock.now);
		});
		expect(reads(calls)).toEqual(['mget', 'mget']);
		expect(await commands(redis, () => fresh.loaders.loadEventBundle('USAZGIQ'))).toEqual([]);
	});
});

describe('redis commands for a team calendar', () => {
	it('reads the team, the event list and every event in three batches, then nothing', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).eventPage('USAZGIQ');
		const season = teamSeason(26670, 'SCA Iron Eagles', [
			{ event: eventSummary({ code: 'USAZGIQ' }), stats: null, awards: [] },
			{ event: eventSummary({ code: 'USAZCMP', start: '2027-02-20', end: '2027-02-20' }), stats: null, awards: [] }
		]);
		const entry = { body: season, lastModified: null, fetchedAt: LIVE };
		await redis.set('pitstop:cache:scout:2026:team:26670', JSON.stringify(entry), { ex: 3600 });
		const fresh = instance(redis, clock);
		const feed = () => teamFeed(fresh.loaders, 26670, 'https://www.ftcpitstop.com', clock.now);
		const calls = await commands(redis, feed);
		expect(reads(calls)).toEqual(['mget', 'mget', 'mget']);
		expect(await commands(redis, feed)).toEqual([]);
	});
});

describe('redis commands for a team badge', () => {
	it('reads the team and the season ratings in one batch, then nothing', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await instance(redis, clock).analysis.loadSeasonRatings();
		const entry = { body: teamSeason(26670, 'SCA Iron Eagles'), lastModified: null, fetchedAt: LIVE };
		await redis.set('pitstop:cache:scout:2026:team:26670', JSON.stringify(entry), { ex: 3600 });
		const fresh = instance(redis, clock);
		const deps = {
			loadTeamSeason: fresh.loaders.loadTeamSeason,
			loadSeasonRatings: () => fresh.analysis.loadSeasonRatingsWithin()
		};
		let facts: Awaited<ReturnType<typeof loadBadgeFacts>> = null;
		const calls = await commands(redis, async () => {
			facts = await loadBadgeFacts(deps, 26670, clock.now);
		});
		expect(calls).toEqual(['mget']);
		expect(facts).toMatchObject({ number: 26670, complete: true });
		expect(await commands(redis, () => loadBadgeFacts(deps, 26670, clock.now))).toEqual([]);
	});
});

describe('redis commands for region pages', () => {
	function regionPages(page: ReturnType<typeof instance>, redis: FakeRedis, clock: { now: number }) {
		const now = () => clock.now;
		const rosters = createRosters({
			cache: page.cache,
			fetchRosters: async () => ({
				eventsSearch: [{ code: 'USAZGIQ', teams: [{ teamNumber: 26670, stats: {} }] }]
			})
		});
		const strength = createStrength({
			cache: page.cache,
			loadRosters: rosters.loadRosters,
			loadSeasonEvents: page.loaders.loadSeasonEvents,
			loadSeasonRatings: page.analysis.loadSeasonRatings,
			now
		});
		const advancement = createAdvancement({
			cache: page.cache,
			store: redisStore(redis),
			loadSeasonEvents: page.loaders.loadSeasonEvents,
			teamNames: async () => null,
			now
		});
		return createRegions({
			loadSeasonEvents: page.loaders.loadSeasonEvents,
			loadRosters: rosters.loadRosters,
			loadSeasonRatings: page.analysis.loadSeasonRatings,
			loadTeams: async () => (await page.loaders.searchIndex()).teams,
			loadStrength: strength.loadStrength,
			loadAdvancement: advancement.loadAdvancement,
			loadRecords: async () => {
				const model = await page.analysis.loadSeasonModelWithin();
				return model ? buildRecordDataset(model.matches).rows : null;
			},
			finishedEvents: page.loaders.finishedEvents,
			now
		});
	}

	async function seedTeams(redis: FakeRedis) {
		const team = { number: 26670, name: 'SCA Iron Eagles', city: 'Phoenix', state: 'AZ' };
		const entry = { body: [{ ...team, country: 'USA' }], lastModified: null, fetchedAt: LIVE };
		await redis.set('pitstop:cache:ftc:2026:teams:all:v2', JSON.stringify(entry), { ex: 86_400 });
	}

	it('reads every cached part in at most two batches on a fresh instance, then nothing', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await seedTeams(redis);
		const warm = regionPages(instance(redis, clock), redis, clock);
		const page = await warm.loadRegion('USAZ');
		expect(page.summary.events).toBe(2);
		expect(page.teams.map((team) => team.name)).toContain('SCA Iron Eagles');
		const fresh = regionPages(instance(redis, clock), redis, clock);
		const cold = reads(await commands(redis, () => fresh.loadRegion('USAZ')));
		expect(cold.length).toBeGreaterThan(0);
		expect(cold.length).toBeLessThanOrEqual(2);
		expect(cold.every((call) => call === 'mget')).toBe(true);
		expect(await commands(redis, () => fresh.loadRegion('USAZ'))).toEqual([]);
		expect(await commands(redis, () => fresh.loadRegionList())).toEqual([]);
	});

	it('reads the region list in one batch on a fresh instance', async () => {
		const redis = createFakeRedis(() => LIVE);
		const clock = { now: LIVE };
		await seedTeams(redis);
		await regionPages(instance(redis, clock), redis, clock).loadRegion('USAZ');
		const fresh = regionPages(instance(redis, clock), redis, clock);
		expect(await commands(redis, () => fresh.loadRegionList())).toEqual(['mget']);
		expect(await commands(redis, () => fresh.loadRegionList())).toEqual([]);
	});
});

describe('team season policy', () => {
	const at = (start: string, end: string) => ({ event: { start, end } as EventSummary });

	it('refreshes often only around a team event', () => {
		const now = Date.parse('2026-11-19T12:00:00Z');
		expect(teamPolicy(null, now).ttl).toBe(300);
		expect(teamPolicy({ events: [at('2026-11-20', '2026-11-21')] }, now).ttl).toBe(300);
		expect(teamPolicy({ events: [at('2026-11-14', '2026-11-16')] }, now).ttl).toBe(300);
		expect(teamPolicy({ events: [at('2026-10-04', '2026-10-04')] }, now).ttl).toBe(21_600);
		expect(teamPolicy({ events: [at('2026-12-12', '2026-12-12')] }, now).ttl).toBe(21_600);
	});
});
