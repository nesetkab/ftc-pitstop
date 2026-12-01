<script lang="ts">
	import type { EventTiming, MatchForecast } from '#lib/analysis/types.ts';
	import { fixed } from '#lib/format/number.ts';
	import { pct } from '#lib/format/pct.ts';
	import { longDate, time } from '#lib/format/time.ts';
	import type { Match } from '#lib/types.ts';
	import MatchCards, { type MatchCard } from '#lib/ui/MatchCards.svelte';
	import { localDate } from '#lib/format/calendar.ts';
	import { matchCard } from './matches.ts';

	interface Props {
		code: string;
		matches: Match[];
		timezone: string;
		names?: ReadonlyMap<number, string>;
		forecasts?: Record<string, MatchForecast> | null;
		timing?: EventTiming | null;
		followed?: ReadonlySet<number>;
		byDay?: boolean;
		onpick?: (team: number) => void;
	}

	let {
		code,
		matches,
		timezone,
		names,
		forecasts = null,
		timing = null,
		followed = new Set(),
		byDay = false,
		onpick
	}: Props = $props();

	const showForecast = $derived(
		forecasts !== null && matches.some((match) => !match.result && forecasts?.[match.key])
	);

	const days = $derived.by(() => {
		const groups: { day: string; cards: MatchCard[] }[] = [];
		for (const match of matches) {
			const day =
				byDay && match.scheduledTime !== null ? localDate(match.scheduledTime, timezone) : '';
			const card = cardFor(match);
			const last = groups.at(-1);
			if (last && last.day === day) last.cards.push(card);
			else groups.push({ day, cards: [card] });
		}
		return groups;
	});

	function cardFor(match: Match): MatchCard {
		const card = matchCard(match, { code, names, followed });
		const expected = match.result ? null : (timing?.matches[match.key]?.expectedStart ?? null);
		const when = expected ?? match.scheduledTime;
		const forecast = forecasts?.[match.key];
		const sub = when === null ? null : `${expected === null ? '' : '~'}${time(when, timezone)}`;
		if (match.result || !forecast) return { ...card, sub };
		return {
			...card,
			sub,
			score: { red: fixed(forecast.red.score, 0), blue: fixed(forecast.blue.score, 0) },
			predicted: true
		};
	}

	function favorite(forecast: MatchForecast) {
		return forecast.red.win >= forecast.blue.win
			? { alliance: 'red' as const, label: 'Red', win: forecast.red.win }
			: { alliance: 'blue' as const, label: 'Blue', win: forecast.blue.win };
	}
</script>

{#snippet chance(card: MatchCard)}
	{@const forecast = card.predicted ? forecasts?.[card.key] : null}
	{#if forecast}
		{@const pick = favorite(forecast)}
		<span class="chance"><span class={pick.alliance}>{pick.label}</span> {pct(pick.win)}</span>
	{/if}
{/snippet}

<div class="schedule">
	{#each days as group, index (index)}
		<div class="day">
			{#if group.day}
				<h3 class="date">{longDate(group.day)}</h3>
			{/if}
			<MatchCards
				items={group.cards}
				label={group.day ? `Matches on ${longDate(group.day)}` : 'Match schedule'}
				extra={showForecast ? chance : undefined}
				{onpick}
			/>
		</div>
	{/each}
</div>

<style>
	.schedule {
		display: grid;
		gap: 18px;
	}

	.day {
		display: grid;
		gap: 6px;
	}

	.date {
		margin: 0;
		font-size: 13px;
		font-weight: 600;
		color: var(--text-2);
	}

	.chance {
		min-width: 6.5em;
		text-align: right;
		color: var(--text-2);
	}

	.red {
		color: var(--red);
	}

	.blue {
		color: var(--blue);
	}
</style>
