import { createHash } from 'node:crypto';
import { analyzeEvent, retime } from '#lib/analysis/analyze.ts';
import {
	buildSeason,
	contextFromPack,
	eventRatings,
	packSeason,
	teamHistory,
	type SeasonModel,
	type SeasonPack
} from '#lib/analysis/season.ts';
import type {
	AnalysisContext,
	EventAnalysis,
	SeasonEventRatings,
	SeasonRatings,
	TeamRatingHistory
} from '#lib/analysis/types.ts';
import { SEASON } from '#lib/game/biobuzz.ts';
import { dayNumber, MODEL_VERSION, previousFrom, type PriorRel } from '#lib/model/opr.ts';
import previousSeason from '#lib/model/previous-2025.json';
import {
	keepAlive,
	LruMap,
	cache as sharedCache,
	type Cache,
	type CachePolicy
} from '#lib/server/cache.ts';
import { DataError, describeError, unavailable } from '#lib/server/errors.ts';
import {
	analysisKey,
	ARCHIVE_POLICY,
	eventTier,
	isArchived,
	loaders as defaultLoaders,
	normalizeEventCode,
	normalizeTeamNumber,
	type EventTier,
	type Loaders
} from '#lib/server/event.ts';
import { CACHE_CONTROL } from '#lib/server/http.ts';
import type { EventBundle, EventPhase, SeasonMatch } from '#lib/types.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const RETRY = 10 * MINUTE;
const DAY_SECONDS = 86_400;
const HOMES_WAIT_MS = 1_000;

export const RATINGS_POLICY: CachePolicy = { ttl: 3600, maxStale: DAY_SECONDS };

const RATINGS_KEY = `analysis:${SEASON}:ratings:v${MODEL_VERSION}:home`;
const EVENT_RATINGS_KEY = `analysis:${SEASON}:event-ratings:v${MODEL_VERSION}`;
const PRIORS_KEY = `analysis:${SEASON}:priors:v${MODEL_VERSION}`;

export function analysisPolicy(tier: EventTier, phase: EventPhase): CachePolicy {
	if (tier === 'finished') return { ttl: DAY_SECONDS, maxStale: 7 * DAY_SECONDS };
	if (tier === 'upcoming') return { ttl: 600, maxStale: DAY_SECONDS };
	if (phase === 'done') return { ttl: 300, maxStale: DAY_SECONDS };
	return { ttl: 15, maxStale: 300 };
}

function fingerprint(bundle: EventBundle, season: SeasonPack | null): string {
	const content = JSON.stringify([
		season?.generatedAt ?? null,
		bundle.event,
		bundle.teams,
		bundle.matches,
		bundle.rankings,
		bundle.alliances,
		bundle.phase
	]);
	return createHash('sha1').update(content).digest('base64');
}

class ColdStart extends Error {}

class Incomplete extends Error {
	readonly model: SeasonModel;

	constructor(model: SeasonModel) {
		super('Season data is incomplete');
		this.model = model;
	}
}

function within<T>(task: Promise<T>, ms: number): Promise<T> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new ColdStart()), Math.max(0, ms));
		task.then(
			(value) => {
				clearTimeout(timer);
				resolve(value);
			},
			(error: unknown) => {
				clearTimeout(timer);
				reject(error);
			}
		);
	});
}

function teamsOf(bundle: EventBundle): number[] {
	const teams = new Set(bundle.teams.map((team) => team.number));
	for (const match of bundle.matches)
		for (const side of [match.red, match.blue]) for (const t of side) teams.add(t.team);
	for (const ranking of bundle.rankings) teams.add(ranking.team);
	for (const alliance of bundle.alliances)
		for (const team of [alliance.captain, ...alliance.picks, alliance.backup])
			if (team) teams.add(team);
	return [...teams].sort((a, b) => a - b);
}

export interface SeasonData {
	matches: SeasonMatch[];
	complete: boolean;
	generatedAt: number;
}

export interface AnalysisDeps {
	loaders: Pick<Loaders, 'loadEventBundle' | 'loadSeasonMatches'> &
		Partial<Pick<Loaders, 'loadSeasonTeams' | 'loadSeasonEvents'>>;
	cache: Cache;
	previous?: Map<number, PriorRel>;
	now?: () => number;
	budgetMs?: number;
	background?: (task: Promise<unknown>) => void;
}

export function createAnalysis(deps: AnalysisDeps) {
	const { loaders, cache } = deps;
	const now = deps.now ?? Date.now;
	const previous = deps.previous ?? previousFrom(previousSeason);
	const budget = deps.budgetMs ?? 2500;
	const background = deps.background ?? keepAlive;
	let current: { model: SeasonModel; expires: number } | null = null;
	let pending: Promise<SeasonModel> | null = null;
	let pendingSince = 0;
	let packed: { model: SeasonModel; pack: SeasonPack } | null = null;
	let season: { data: SeasonData; expires: number } | null = null;
	let loading: Promise<SeasonData> | null = null;
	const analyzed = new LruMap<{ key: string; analysis: EventAnalysis }>(100);

	function analyzeOnce(
		bundle: EventBundle,
		season: SeasonPack | null,
		teams: number[],
		day: number
	) {
		const time = now();
		const key = fingerprint(bundle, season);
		const known = analyzed.get(bundle.event.code);
		if (known?.key === key) return retime(known.analysis, bundle, time);
		const context = contextFromPack(season, teams, day, previous);
		const analysis = analyzeEvent(bundle, context, { now: time });
		analyzed.set(bundle.event.code, { key, analysis });
		return analysis;
	}

	async function loadHomes(): Promise<Map<number, string>> {
		const [teams, season] = await Promise.all([
			loaders.loadSeasonTeams?.().catch(() => null),
			loaders.loadSeasonEvents?.().catch(() => null)
		]);
		const regions = new Set(season?.events.map((event) => event.region));
		const homes = new Map<number, string>();
		for (const team of teams?.body ?? []) {
			if (team.region && regions.has(team.region)) homes.set(team.number, team.region);
		}
		return homes;
	}

	function usable(time: number): SeasonData | null {
		if (!season || time >= season.data.generatedAt + DAY_SECONDS * 1000) return null;
		return season.data;
	}

	function freshSeason(): Promise<SeasonData> {
		if (season && now() < season.expires) return Promise.resolve(season.data);
		loading ??= loaders
			.loadSeasonMatches()
			.then(({ matches, missing }) => {
				if (matches.length === 0) throw unavailable('Season matches are unavailable right now');
				const data = { matches, complete: missing.length === 0, generatedAt: now() };
				const kept = usable(now());
				if (data.complete || !kept?.complete) {
					season = { data, expires: now() + (data.complete ? HOUR : RETRY) };
				} else {
					season = { data: kept, expires: now() + RETRY };
				}
				return data;
			})
			.finally(() => {
				loading = null;
			});
		return loading;
	}

	function loadSeason(): Promise<SeasonData> {
		const fresh = freshSeason();
		const kept = usable(now());
		if (!kept || !loading) return fresh;
		background(
			fresh.catch((error: unknown) =>
				console.warn(`season matches refresh failed: ${describeError(error)}`)
			)
		);
		return Promise.resolve(kept);
	}

	async function build(): Promise<SeasonModel> {
		const homes = loadHomes();
		const data = await freshSeason();
		return buildSeason(data.matches, {
			previous,
			now: now(),
			complete: data.complete,
			homes: (await settleWithin(homes, HOMES_WAIT_MS)) ?? new Map()
		});
	}

	function packOf(model: SeasonModel): SeasonPack {
		if (packed?.model !== model) packed = { model, pack: packSeason(model) };
		return packed.pack;
	}

	async function publish(model: SeasonModel): Promise<void> {
		await Promise.all([
			cache.put(PRIORS_KEY, packOf(model), RATINGS_POLICY),
			cache.put(RATINGS_KEY, model.ratings, RATINGS_POLICY),
			cache.put(EVENT_RATINGS_KEY, eventRatings(model), RATINGS_POLICY)
		]);
	}

	async function loadSeasonPack(): Promise<SeasonPack> {
		try {
			const value = await cache.get<SeasonPack>(PRIORS_KEY, RATINGS_POLICY, async () => {
				const model = await loadSeasonModel();
				if (!model.complete) throw new Incomplete(model);
				return { status: 'ok', body: packOf(model) };
			});
			return value.body;
		} catch (error) {
			if (error instanceof Incomplete) return packOf(error.model);
			throw error;
		}
	}

	function loadSeasonModel(): Promise<SeasonModel> {
		const time = now();
		if (current && time < current.expires) return Promise.resolve(current.model);
		if (!pending) {
			pendingSince = time;
			pending = build()
				.then((model) => {
					const kept = current?.model;
					if (!model.complete && kept?.complete && now() < kept.generatedAt + DAY_SECONDS * 1000) {
						current = { model: kept, expires: now() + RETRY };
						return kept;
					}
					current = { model, expires: now() + (model.complete ? HOUR : RETRY) };
					if (model.complete) background(publish(model));
					return model;
				})
				.finally(() => {
					pending = null;
				});
			if (current) {
				background(
					pending.catch((error: unknown) =>
						console.warn(`season ratings refresh failed: ${describeError(error)}`)
					)
				);
			}
		}
		if (current && time < current.model.generatedAt + DAY_SECONDS * 1000) {
			return Promise.resolve(current.model);
		}
		return pending;
	}

	async function loadEventAnalysisEntry(
		input: string
	): Promise<{ analysis: EventAnalysis; cacheControl: string }> {
		const code = normalizeEventCode(input);
		let pack: Promise<SeasonPack> | null = null;
		const { cacheControl, ...bundle } = await loaders.loadEventBundle(code);
		const teams = teamsOf(bundle);
		const day = dayNumber(bundle.event.start);
		const policy = isArchived(bundle.event, now())
			? ARCHIVE_POLICY
			: analysisPolicy(eventTier(bundle.event, now()), bundle.phase);
		try {
			const value = await cache.get<EventAnalysis>(
				analysisKey(bundle.event.code),
				policy,
				async () => {
					pack = loadSeasonPack();
					const deadline = pending ? Math.max(now(), pendingSince + budget) : now() + budget;
					const season = await within(pack, deadline - now()).catch(() => {
						throw new ColdStart();
					});
					return { status: 'ok', body: analyzeOnce(bundle, season, teams, day) };
				}
			);
			return { analysis: value.body, cacheControl };
		} catch (error) {
			if (!(error instanceof ColdStart)) throw error;
			const running = pack ?? pending;
			if (running) background(running);
			return {
				analysis: analyzeOnce(bundle, null, teams, day),
				cacheControl: CACHE_CONTROL.live
			};
		}
	}

	async function loadEventAnalysis(code: string): Promise<EventAnalysis | null> {
		try {
			return (await loadEventAnalysisEntry(code)).analysis;
		} catch (error) {
			if (error instanceof DataError && error.status === 404) return null;
			throw error;
		}
	}

	async function loadSeasonRatings(): Promise<SeasonRatings | null> {
		try {
			const value = await cache.get<SeasonRatings>(RATINGS_KEY, RATINGS_POLICY, async () => {
				const model = await loadSeasonModel();
				if (!model.complete) throw new Incomplete(model);
				return { status: 'ok', body: model.ratings };
			});
			return value.body;
		} catch (error) {
			if (error instanceof Incomplete) return error.model.ratings;
			return null;
		}
	}

	async function loadSeasonEventRatings(): Promise<SeasonEventRatings | null> {
		try {
			const value = await cache.get<SeasonEventRatings>(
				EVENT_RATINGS_KEY,
				RATINGS_POLICY,
				async () => {
					const model = await loadSeasonModel();
					if (!model.complete) throw new Incomplete(model);
					return { status: 'ok', body: eventRatings(model) };
				}
			);
			return value.body;
		} catch (error) {
			if (error instanceof Incomplete) return eventRatings(error.model);
			return null;
		}
	}

	async function loadTeamRatingHistory(number: number | string): Promise<TeamRatingHistory | null> {
		const team = normalizeTeamNumber(number);
		return teamHistory(await loadSeasonModel(), team);
	}

	async function settleWithin<T>(task: Promise<T>, ms: number): Promise<T | null> {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const timeout = new Promise<null>((resolve) => {
			timer = setTimeout(() => resolve(null), ms);
		});
		const result = await Promise.race([task.catch(() => null), timeout]);
		clearTimeout(timer);
		if (result === null) background(task);
		return result;
	}

	function loadSeasonWithin(ms: number = budget): Promise<SeasonData | null> {
		return settleWithin(loadSeason(), ms);
	}

	function loadSeasonModelWithin(ms: number = budget): Promise<SeasonModel | null> {
		return settleWithin(loadSeasonModel(), ms);
	}

	function loadSeasonRatingsWithin(ms: number = budget): Promise<SeasonRatings | null> {
		return settleWithin(loadSeasonRatings(), ms);
	}

	function loadSeasonEventRatingsWithin(ms: number = budget): Promise<SeasonEventRatings | null> {
		return settleWithin(loadSeasonEventRatings(), ms);
	}

	function loadTeamRatingHistoryWithin(
		number: number | string,
		ms: number = budget
	): Promise<TeamRatingHistory | null> {
		return settleWithin(loadTeamRatingHistory(number), ms);
	}

	async function priorsForTeams(numbers: number[], beforeTime: number): Promise<AnalysisContext> {
		const teams = [...new Set(numbers)].sort((a, b) => a - b);
		const pack = await settleWithin(loadSeasonPack(), budget);
		return contextFromPack(pack, teams, dayNumber(new Date(beforeTime).toISOString()), previous);
	}

	return {
		loadSeasonWithin,
		loadSeasonModel,
		loadSeasonModelWithin,
		loadEventAnalysis,
		loadEventAnalysisEntry,
		loadSeasonRatings,
		loadSeasonRatingsWithin,
		loadSeasonEventRatings,
		loadSeasonEventRatingsWithin,
		loadTeamRatingHistory,
		loadTeamRatingHistoryWithin,
		priorsForTeams
	};
}

export const analysis = createAnalysis({ loaders: defaultLoaders, cache: sharedCache });

export const {
	loadSeasonWithin,
	loadSeasonModelWithin,
	loadEventAnalysis,
	loadEventAnalysisEntry,
	loadSeasonRatings,
	loadSeasonRatingsWithin,
	loadSeasonEventRatingsWithin,
	loadTeamRatingHistory,
	loadTeamRatingHistoryWithin,
	priorsForTeams
} = analysis;
