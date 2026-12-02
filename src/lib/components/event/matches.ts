import { bracketSizes, matchTitle, parseMatchDescription } from '#lib/format/match.ts';
import type { AllianceColor, Match } from '#lib/types.ts';
import type { MatchCard } from '#lib/ui/MatchCards.svelte';

export interface CardContext {
	code: string;
	names?: ReadonlyMap<number, string>;
	followed?: ReadonlySet<number>;
	teamLink?: (team: number) => string;
}

export function teamNumbers(match: Match, color: AllianceColor): number[] {
	return match[color].map((team) => team.team);
}

export function lost(match: Match, color: AllianceColor): boolean {
	const winner = match.result?.winner ?? null;
	return winner !== null && winner !== color;
}

export function quals(matches: Match[]): Match[] {
	return matches.filter((match) => match.level === 'qual');
}

export function isFinalsOnly(match: Match): boolean {
	return match.level === 'playoff' && match.label.startsWith('F');
}

export function titleOf(match: Match, matches: readonly Match[] = []): string {
	if (match.level === 'qual') return `Qualification ${match.number}`;
	if (isFinalsOnly(match)) return `Finals match ${match.number}`;
	const parsed = parseMatchDescription(match.description);
	if (parsed && parsed.level === 'playoff') {
		const playoffs = [match, ...matches].filter((entry) => entry.level === 'playoff');
		return matchTitle(
			{ ...parsed, game: match.number > 1 ? match.number : undefined },
			bracketSizes(playoffs.map((entry) => entry.description))
		);
	}
	return match.description || match.label;
}

export function matchHref(code: string, match: Pick<Match, 'key'>): string {
	return `/events/${code}/matches/${match.key}`;
}

export function teamHref(team: number, eventCode?: string | null): string {
	return eventCode ? `/events/${eventCode}/teams/${team}` : `/teams/${team}`;
}

export function isMatchKey(key: string): boolean {
	return /^[qp]\d{1,3}(-\d{1,3})?$/.test(key);
}

export function hasTeam(match: Match, team: number): boolean {
	return (
		match.red.some((entry) => entry.team === team) ||
		match.blue.some((entry) => entry.team === team)
	);
}

export function sideOf(match: Match, team: number): AllianceColor | null {
	if (match.red.some((entry) => entry.team === team)) return 'red';
	if (match.blue.some((entry) => entry.team === team)) return 'blue';
	return null;
}

export function frontierIndex(matches: Match[]): number {
	return matches.findLastIndex((match) => match.actualTime !== null || match.result !== null);
}

export function nextMatchIndex(matches: Match[], team: number): number {
	const active = frontierIndex(matches);
	const ours = (match: Match) => match.result === null && sideOf(match, team) !== null;
	const ahead = matches.findIndex((match, index) => index >= active && ours(match));
	if (ahead !== -1) return ahead;
	return matches.findIndex(
		(match, index) =>
			index < active &&
			ours(match) &&
			(match.actualTime !== null ||
				matches.some(
					(later, after) => after >= active && later.result === null && later.level === match.level
				))
	);
}

export function opposite(color: AllianceColor): AllianceColor {
	return color === 'red' ? 'blue' : 'red';
}

export function scheduleTimes(matches: Match[]) {
	return matches.map((match) => ({
		key: match.key,
		scheduled: match.scheduledTime,
		actual: match.actualTime ?? (match.result ? (match.postedTime ?? match.scheduledTime) : null)
	}));
}

export function neighbors(matches: Match[], key: string) {
	const index = matches.findIndex((match) => match.key === key);
	return {
		previous: index > 0 ? matches[index - 1] : null,
		next: index >= 0 && index < matches.length - 1 ? matches[index + 1] : null
	};
}

export function matchCard(match: Match, context: CardContext): MatchCard {
	const { code, names, followed, teamLink = (team: number) => teamHref(team, code) } = context;
	const side = (color: AllianceColor) =>
		match[color].map((entry) => ({
			team: entry.team,
			name: names?.get(entry.team) ?? null,
			href: teamLink(entry.team),
			me: followed?.has(entry.team) ?? false,
			dim: entry.noShow
		}));
	const result = match.result;
	return {
		key: match.key,
		label: match.label,
		href: matchHref(code, match),
		red: side('red'),
		blue: side('blue'),
		score: result ? { red: result.red.total, blue: result.blue.total } : null,
		winner: result ? (result.winner ?? 'tie') : null,
		ours: followed ? hasAny(match, followed) : false
	};
}

function hasAny(match: Match, teams: ReadonlySet<number>): boolean {
	return [...match.red, ...match.blue].some((entry) => teams.has(entry.team));
}

export function teamParam(url: {
	searchParams: { get(name: string): string | null };
}): number | null {
	const value = Number(url.searchParams.get('team'));
	return Number.isInteger(value) && value > 0 ? value : null;
}
