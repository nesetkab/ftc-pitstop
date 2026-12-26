import { describe, expect, it, vi } from 'vitest';
import { analyzeEvent } from '#lib/analysis/analyze.ts';
import { toModelEvent } from '#lib/analysis/convert.ts';
import { baseContext, buildSeason } from '#lib/analysis/season.ts';
import { EVENT_RATING_STRIDE } from '#lib/analysis/types.ts';
import { previousFrom, rateSeason } from '#lib/model/opr.ts';
import previous2025 from '#lib/model/previous-2025.json';
import { eventSummary } from '#lib/components/team/fixtures.ts';
import { createAnalysis } from '#lib/server/analysis.ts';
import { createCache } from '#lib/server/cache.ts';
import { CACHE_CONTROL } from '#lib/server/http.ts';
import type { SearchTeam, SeasonMatch } from '#lib/types.ts';
import { bundleFor, fixtureLoaders, seasonMatchesOf } from './helpers.ts';
import { ceiling } from '../timing.ts';

const NOW = Date.parse('2026-11-19T12:00:00Z');
const previous = previousFrom(previous2025);
const gilbert = await bundleFor('USAZGIQ');
const earlier = seasonMatchesOf(gilbert, 'USAZXXQ', '2026-11-07');

function setup(
	options: { season?: () => Promise<SeasonMatch[]>; budgetMs?: number; clock?: () => number } = {}
) {
	const season = vi.fn(async () => ({
		matches: await (options.season ?? (async () => earlier))(),
		fetchedAt: NOW,
		stale: false,
		missing: []
	}));
	const background = vi.fn();
	const analysis = createAnalysis({
		loaders: { loadEventBundle: fixtureLoaders().loadEventBundle, loadSeasonMatches: season },
		cache: createCache({ onError: () => {}, now: options.clock ?? (() => NOW) }),
		previous,
		now: options.clock ?? (() => NOW),
		budgetMs: options.budgetMs,
		background
	});
	return { ...analysis, season, background };
}

describe('season model', () => {
	it('reads season matches the same way as event bundles', () => {
		const fromSeason = buildSeason(earlier, { previous, now: NOW }).run.events.get('USAZXXQ')!;
		const fromBundle = rateSeason([toModelEvent(gilbert)], { previous }).events.get('USAZGIQ')!;
		for (const team of fromBundle.rater.teams) {
			expect(fromSeason.rater.value(team)).toBeCloseTo(fromBundle.rater.value(team), 9);
			expect(fromSeason.rater.value(team, 'hive')).toBeCloseTo(
				fromBundle.rater.value(team, 'hive'),
				9
			);
		}
	});
});

describe('season regions', () => {
	const montana = earlier.map((m) => ({ ...m, eventCode: 'USMTXXQ', region: 'USMT' }));
	const utah = seasonMatchesOf(gilbert, 'USUTXXQ', '2026-11-14')
		.slice(0, 6)
		.map((m) => ({ ...m, region: 'USUT' }));
	const [visitor, local] = earlier[0].red.teams;
	const regionsOf = (matches: SeasonMatch[], homes?: Map<number, string>) =>
		new Map(
			buildSeason(matches, { previous, now: NOW, homes }).ratings.teams.map((t) => [
				t.team,
				t.region
			])
		);

	it('uses the home region for a team that only played away', () => {
		const regions = regionsOf(montana, new Map([[visitor, 'USUT']]));
		expect(regions.get(visitor)).toBe('USUT');
		expect(regions.get(local)).toBe('USMT');
	});

	it('falls back to the region with the most matches when the home region is unknown', () => {
		const regions = regionsOf([...montana, ...utah], new Map());
		expect(regions.get(visitor)).toBe('USMT');
		expect(regionsOf([...montana, ...utah]).get(visitor)).toBe('USMT');
	});

	it('prefers the home region over the region with the most matches', () => {
		const regions = regionsOf([...montana, ...utah], new Map([[visitor, 'USUT']]));
		expect(regions.get(visitor)).toBe('USUT');
		const homes = new Map([[visitor, 'USCALA']]);
		expect(regionsOf([...montana, ...utah], homes).get(visitor)).toBe('USCALA');
	});
});

describe('createAnalysis', () => {
	it('ranks the season and caches the ratings', async () => {
		const data = setup();
		const ratings = (await data.loadSeasonRatings())!;
		expect(ratings.teams).toHaveLength(27);
		expect(ratings.teams.map((t) => t.rank)).toEqual(ratings.teams.map((_, i) => i + 1));
		expect(ratings.teams[0].percentile).toBe(1);
		expect(ratings.teams.at(-1)!.percentile).toBe(0);
		expect(ratings.teams.every((t) => t.region === 'USAZ' && t.events === 1 && t.matches > 0)).toBe(
			true
		);
		await data.loadSeasonRatings();
		expect(data.season).toHaveBeenCalledTimes(1);
	});

	it('takes home regions from the season team list', async () => {
		const [visitor] = earlier[0].red.teams;
		const home = { number: visitor, name: 'Visitor', city: null, state: null, country: null };
		const value = <T>(body: T) => ({ body, lastModified: null, fetchedAt: NOW, stale: false });
		const build = (teams: () => Promise<SearchTeam[]>) =>
			createAnalysis({
				loaders: {
					loadEventBundle: fixtureLoaders().loadEventBundle,
					loadSeasonMatches: async () => ({
						matches: earlier,
						fetchedAt: NOW,
						stale: false,
						missing: []
					}),
					loadSeasonTeams: async () => value(await teams()),
					loadSeasonEvents: async () => ({
						events: [eventSummary({ region: 'USAZ' }), eventSummary({ region: 'USUT' })],
						fetchedAt: NOW,
						stale: false
					})
				},
				cache: createCache({ onError: () => {}, now: () => NOW }),
				previous,
				now: () => NOW,
				background: vi.fn()
			});
		const regionOf = async (teams: () => Promise<SearchTeam[]>) =>
			(await build(teams).loadSeasonRatings())!.teams.find((t) => t.team === visitor)!.region;
		expect(await regionOf(async () => [{ ...home, region: 'USUT' }])).toBe('USUT');
		expect(await regionOf(async () => [{ ...home, region: 'USTX' }])).toBe('USAZ');
		expect(await regionOf(async () => [{ ...home, region: null }])).toBe('USAZ');
		expect(
			await regionOf(async () => {
				throw new Error('down');
			})
		).toBe('USAZ');
	});

	it('analyzes an event with priors from earlier events only', async () => {
		const data = setup();
		const { analysis, cacheControl } = await data.loadEventAnalysisEntry('usazgiq');
		expect(cacheControl).toBe(CACHE_CONTROL.finished);
		const teams = analysis.ratings.map((r) => r.team);
		const before = await data.priorsForTeams(teams, Date.parse('2026-11-14T00:00:00Z'));
		expect(Object.keys(before.states)).toHaveLength(27);
		const sameDay = await data.priorsForTeams(teams, Date.parse('2026-11-07T15:00:00Z'));
		expect(Object.keys(sameDay.states)).toHaveLength(0);
		const cold = analyzeEvent(gilbert, baseContext(teams, previous), { now: NOW });
		expect(analysis.ratings[0].prior).not.toBeCloseTo(
			cold.ratings.find((r) => r.team === analysis.ratings[0].team)!.prior,
			1
		);
		expect((await data.loadEventAnalysis('USAZGIQ'))!.generatedAt).toBe(analysis.generatedAt);
		expect(await data.loadEventAnalysis('NOPE123')).toBeNull();
	});

	it('answers right away with last season priors while the season loads', async () => {
		const started = performance.now();
		const data = setup({
			season: () => new Promise(() => {}),
			budgetMs: 200,
			clock: () => NOW + Math.round(performance.now() - started)
		});
		const { analysis, cacheControl } = await data.loadEventAnalysisEntry('USAZGIQ');
		expect(cacheControl).toBe(CACHE_CONTROL.live);
		expect(data.background).toHaveBeenCalledTimes(1);
		const start = performance.now();
		await data.loadEventAnalysisEntry('USAZGIQ');
		expect(performance.now() - start).toBeLessThan(ceiling(600));
		expect(data.background).toHaveBeenCalledTimes(2);
		const teams = analysis.ratings.map((r) => r.team);
		const cold = analyzeEvent(gilbert, baseContext(teams, previous), { now: NOW });
		expect(analysis.ratings).toEqual(cold.ratings);
	});

	it('keeps the last complete season when a refresh comes back with weeks missing', async () => {
		let time = NOW;
		let missing: string[] = [];
		const season = vi.fn(async () => ({
			matches: missing.length > 0 ? earlier.slice(0, 8) : earlier,
			fetchedAt: time,
			stale: missing.length > 0,
			missing
		}));
		const background = vi.fn();
		const analysis = createAnalysis({
			loaders: { loadEventBundle: fixtureLoaders().loadEventBundle, loadSeasonMatches: season },
			cache: createCache({ onError: () => {}, now: () => time }),
			previous,
			now: () => time,
			background
		});
		const full = await analysis.loadSeasonModel();
		expect(full.complete).toBe(true);
		missing = ['2026-11-03'];
		time += 61 * 60_000;
		await analysis.loadSeasonModel();
		await vi.waitFor(() => expect(season).toHaveBeenCalledTimes(2));
		expect(background).toHaveBeenCalledTimes(2);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(await analysis.loadSeasonModel()).toBe(full);
		time += 30_000;
		await analysis.loadSeasonModel();
		expect(season).toHaveBeenCalledTimes(2);
		missing = [];
		time += 10 * 60_000;
		await analysis.loadSeasonModel();
		await vi.waitFor(() => expect(season).toHaveBeenCalledTimes(3));
		await new Promise((resolve) => setTimeout(resolve, 0));
		const back = await analysis.loadSeasonModel();
		expect(back).not.toBe(full);
		expect(back.complete).toBe(true);
	});

	it('shares one season load between the match list and the ratings', async () => {
		let time = NOW;
		const season = vi.fn(async () => ({
			matches: earlier,
			fetchedAt: time,
			stale: false,
			missing: []
		}));
		const analysis = createAnalysis({
			loaders: { loadEventBundle: fixtureLoaders().loadEventBundle, loadSeasonMatches: season },
			cache: createCache({ onError: () => {}, now: () => time }),
			previous,
			now: () => time,
			background: () => {}
		});
		const first = (await analysis.loadSeasonWithin())!;
		expect(first.matches).toBe(earlier);
		expect((await analysis.loadSeasonModel()).matches).toBe(first.matches);
		expect(season).toHaveBeenCalledTimes(1);
		time += 61 * 60_000;
		expect(await analysis.loadSeasonWithin()).toBe(first);
		await vi.waitFor(() => expect(season).toHaveBeenCalledTimes(2));
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect((await analysis.loadSeasonWithin())!.generatedAt).toBe(time);
	});

	it('keeps each event rating so the leaderboard can filter by event', async () => {
		const meet = seasonMatchesOf(gilbert, 'USAZLMQ', '2026-11-14').map((m) => ({
			...m,
			eventType: 'LeagueMeet' as const
		}));
		const data = setup({ season: async () => [...earlier, ...meet] });
		const table = (await data.loadSeasonEventRatings())!;
		const ratings = (await data.loadSeasonRatings())!;
		expect(table.events.map((e) => [e.code, e.type, e.start])).toEqual([
			['USAZXXQ', 'Qualifier', '2026-11-07'],
			['USAZLMQ', 'LeagueMeet', '2026-11-14']
		]);
		const last = new Map<number, number[]>();
		const teams = table.events[1].teams;
		for (let i = 0; i < teams.length; i += EVENT_RATING_STRIDE)
			last.set(teams[i], teams.slice(i, i + EVENT_RATING_STRIDE));
		for (const team of ratings.teams) {
			const [, opr, auto, tips] = last.get(team.team)!;
			expect(opr).toBe(team.opr);
			expect(auto).toBe(team.parts.auto);
			expect(tips).toBe(team.parts.tips);
		}
		await data.loadSeasonEventRatings();
		expect(data.season).toHaveBeenCalledTimes(1);
	});

	it('returns a team rating history', async () => {
		const data = setup();
		const history = (await data.loadTeamRatingHistory('26670'))!;
		expect(history.events).toMatchObject([{ code: 'USAZXXQ', start: '2026-11-07' }]);
		expect(history.points).toHaveLength(history.events[0].matches);
		expect(history.points.at(-1)!.opr).toBeTypeOf('number');
		expect(await data.loadTeamRatingHistory(99998)).toBeNull();
		await expect(data.loadTeamRatingHistory(999998)).rejects.toMatchObject({ status: 404 });
		await expect(data.loadTeamRatingHistory('abc')).rejects.toMatchObject({ status: 404 });
	});
});

describe('live analysis', () => {
	it('reuses the analysis while the event data is unchanged and only redoes the timing', async () => {
		let time = Date.parse('2026-11-14T19:00:00Z');
		let bundle = { ...gilbert, phase: 'playoffs' as const };
		const cache = createCache({ onError: () => {}, now: () => time });
		const analysis = createAnalysis({
			loaders: {
				loadEventBundle: async () => ({ ...bundle, cacheControl: CACHE_CONTROL.live }),
				loadSeasonMatches: async () => ({
					matches: earlier,
					fetchedAt: NOW,
					stale: false,
					missing: []
				})
			},
			cache,
			previous,
			now: () => time,
			background: () => {}
		});
		const next = async () => {
			time += 60_000;
			await analysis.loadEventAnalysisEntry('USAZGIQ');
			await vi.waitFor(() => expect(cache.pending()).toBe(0));
			return (await analysis.loadEventAnalysisEntry('USAZGIQ')).analysis;
		};
		const first = (await analysis.loadEventAnalysisEntry('USAZGIQ')).analysis;
		const second = await next();
		expect(second.generatedAt).toBe(time);
		expect(second.forecasts).toBe(first.forecasts);
		expect(second.ratings).toBe(first.ratings);
		bundle = { ...bundle, matches: bundle.matches.slice(0, -1) };
		const third = await next();
		expect(third.forecasts).not.toBe(first.forecasts);
	});
});
