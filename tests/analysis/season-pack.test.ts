import { describe, expect, it } from 'vitest';
import {
	buildSeason,
	contextFor,
	contextFromPack,
	packSeason,
	type SeasonPack
} from '#lib/analysis/season.ts';
import { previousFrom } from '#lib/model/opr.ts';
import previousSeason from '#lib/model/previous-2025.json';
import type { SeasonMatch } from '#lib/types.ts';
import { bundleFor, seasonMatchesOf } from './helpers.ts';

const previous = previousFrom(previousSeason);
const base = await bundleFor('USAZGIQ');

function moved(code: string, date: string, shift: number): SeasonMatch[] {
	const side = (alliance: SeasonMatch['red']) => ({
		...alliance,
		teams: alliance.teams.map((team) => (team % 2 === 0 ? team : team + shift))
	});
	return seasonMatchesOf(base, code, date).map((match) => ({
		...match,
		red: side(match.red),
		blue: side(match.blue)
	}));
}

const model = buildSeason(
	[
		...moved('AAA', '2026-10-10', 0),
		...moved('BBB', '2026-10-10', 1),
		...moved('CCC', '2026-10-17', 0),
		...moved('DDD', '2026-11-07', 3)
	],
	{ previous, now: 5 }
);
const pack = JSON.parse(JSON.stringify(packSeason(model))) as SeasonPack;
const teams = [...model.states.keys(), 99_998];

describe('season priors summary', () => {
	it('gives the same priors as the full season on every day', () => {
		const days = [...new Set(model.days)].flatMap((day) => [day, day + 1]);
		for (const day of [days[0] - 1, ...days]) {
			expect(contextFromPack(pack, teams, day, previous)).toEqual(
				contextFor(model, teams, day, previous)
			);
		}
	});

	it('falls back to last season without a summary', () => {
		expect(contextFromPack(null, teams, 300, previous)).toEqual(
			contextFor(null, teams, 300, previous)
		);
	});
});
