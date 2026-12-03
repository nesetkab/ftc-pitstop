import {
	availableSources,
	csvDigits,
	csvHeader,
	csvValues,
	parseRankingChoice,
	parseRankingView,
	rankingQuery,
	rankingRows,
	scoreStats,
	sortRankingRows,
	visibleColumns
} from '#lib/components/event/ranking-columns.ts';
import { localRankings, rpCounts } from '#lib/components/event/standings.ts';
import type { EventAnalysis } from '#lib/analysis/types.ts';
import { loadEventAnalysisEntry } from '#lib/server/analysis.ts';
import { round, toCsv, type CsvCell } from '#lib/format/csv.ts';
import { canonicalRedirect } from '#lib/server/canonical.ts';
import { csvResponse } from '#lib/server/csv.ts';
import { loadEventBundle } from '#lib/server/event.ts';
import { CACHE_CONTROL, errorResponse, shortestCache } from '#lib/server/http.ts';
import type { EventBundle } from '#lib/types.ts';
import type { RequestHandler } from './$types';

type Sheet = { header: string[]; rows: CsvCell[][] };

function rpSheet(bundle: EventBundle, names: Map<number, string>): Sheet {
	const counts = localRankings(bundle.matches, bundle.rankings) ? rpCounts(bundle.matches) : null;
	const rows = bundle.rankings.flatMap((row) => {
		const count = counts?.[row.team];
		if (!count || count.played === 0) return [];
		const share = (value: number) => round((value / count.played) * 100, 1);
		const bonus = (count.swarm + count.pollinator1 + count.pollinator2) / count.played;
		return [
			[
				row.rank,
				row.team,
				names.get(row.team) ?? row.name ?? '',
				round(row.rs, 2),
				share(count.wins),
				share(count.swarm),
				share(count.pollinator1),
				share(count.pollinator2),
				round(bonus, 2)
			]
		];
	});
	return {
		header: [
			'Rank',
			'Team',
			'Name',
			'RS',
			'Won %',
			'Swarm %',
			'Pollinator 1 %',
			'Pollinator 2 %',
			'Bonus RS'
		],
		rows
	};
}

function scheduleSheet(
	bundle: EventBundle,
	names: Map<number, string>,
	analysis: EventAnalysis | null
): Sheet {
	const strength = new Map((analysis?.strength ?? []).map((row) => [row.team, row]));
	const rows = bundle.rankings.flatMap((row) => {
		const entry = strength.get(row.team);
		if (!entry) return [];
		return [
			[
				row.rank,
				row.team,
				names.get(row.team) ?? row.name ?? '',
				entry.ratingRank,
				round(entry.partners, 1),
				round(entry.opponents, 1),
				round(entry.partners - entry.opponents, 1)
			]
		];
	});
	return {
		header: [
			'Rank',
			'Team',
			'Name',
			'Rank by aOPR',
			"Partners' aOPR",
			"Opponents' aOPR",
			'Difference'
		],
		rows
	};
}

export const GET: RequestHandler = async ({ params, url }) => {
	const view = parseRankingView(url.searchParams);
	const choice = parseRankingChoice(url.searchParams);
	const moved = canonicalRedirect(
		url,
		view === 'standings' ? rankingQuery(choice) : `?view=${view}`
	);
	if (moved) return moved;
	try {
		const [{ cacheControl, ...bundle }, entry] = await Promise.all([
			loadEventBundle(params.code),
			loadEventAnalysisEntry(params.code).catch(() => null)
		]);
		const names = new Map(bundle.teams.map((team) => [team.number, team.name]));
		const cache = shortestCache(cacheControl, entry?.cacheControl ?? CACHE_CONTROL.live);
		if (view !== 'standings') {
			const sheet =
				view === 'rp'
					? rpSheet(bundle, names)
					: scheduleSheet(bundle, names, entry?.analysis ?? null);
			return csvResponse(
				toCsv(sheet.header, sheet.rows),
				`${bundle.event.code}-${view === 'rp' ? 'ranking-points' : 'schedule-strength'}.csv`,
				cache
			);
		}
		const ratings = entry?.analysis.ratings ?? null;
		const stats = scoreStats(bundle.matches);
		const columns = visibleColumns(choice, availableSources(ratings, stats));
		const digits = csvDigits(columns);
		const rows = sortRankingRows(rankingRows(bundle.rankings, ratings, stats, null), choice).map(
			(row) => [
				row.ranking.rank,
				row.ranking.team,
				names.get(row.ranking.team) ?? row.ranking.name ?? '',
				...csvValues(columns, row).map((value, index) => round(value, digits[index] + 1))
			]
		);
		return csvResponse(
			toCsv(['Rank', 'Team', 'Name', ...csvHeader(columns)], rows),
			`${bundle.event.code}-rankings.csv`,
			cache
		);
	} catch (error) {
		return errorResponse(error, 'Rankings are unavailable right now');
	}
};
