<script lang="ts">
	import type { EventAnalysis } from '#lib/analysis/types.ts';
	import { time } from '#lib/format/time.ts';
	import { sidesFrom, simulateHref } from '#lib/components/simulate/simulate.ts';
	import { hasPlayoffs } from '#lib/game/event-types.ts';
	import type { EventBundle, Match } from '#lib/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import { isMultiDay, weekday } from './dates.ts';
	import MatchBreakdown from './MatchBreakdown.svelte';
	import MatchImpact from './MatchImpact.svelte';
	import MatchScoreCard from './MatchScoreCard.svelte';
	import MatchStakes from './MatchStakes.svelte';
	import MatchTeams from './MatchTeams.svelte';
	import { matchHref, neighbors, teamNumbers, titleOf } from './matches.ts';
	import RpChances from './RpChances.svelte';
	import { matchStakes } from './stakes.ts';
	import { localRankings, rankShifts, type OprShift } from './standings.ts';

	interface Props {
		bundle: Pick<EventBundle, 'event' | 'teams' | 'matches' | 'rankings'>;
		match: Match;
		analysis?: Pick<EventAnalysis, 'forecasts' | 'ratings' | 'timing' | 'projections'> | null;
		oprShifts?: Record<number, OprShift> | null;
		followed?: ReadonlySet<number>;
	}

	let { bundle, match, analysis = null, oprShifts = null, followed = new Set() }: Props = $props();

	const code = $derived(bundle.event.code);
	const zone = $derived(bundle.event.timezone);
	const forecast = $derived(analysis?.forecasts[match.key] ?? null);
	const expected = $derived(
		match.result ? null : (analysis?.timing.matches[match.key]?.expectedStart ?? null)
	);
	const around = $derived(neighbors(bundle.matches, match.key));
	const multiDay = $derived(isMultiDay(bundle.event));
	const ranks = $derived(
		match.result && match.level === 'qual' && localRankings(bundle.matches, bundle.rankings)
			? rankShifts(bundle.matches, match.key)
			: null
	);
	const stakes = $derived(
		analysis && hasPlayoffs(bundle.event.type)
			? matchStakes({ match, matches: bundle.matches, rankings: bundle.rankings, analysis })
			: null
	);

	const simulate = $derived(
		simulateHref(sidesFrom(teamNumbers(match, 'red'), teamNumbers(match, 'blue')))
	);

	function at(value: number) {
		const clock = time(value, zone);
		return multiDay ? `${weekday(value, zone)} at ${clock}` : clock;
	}

	const meta = $derived.by(() => {
		const parts: string[] = [];
		if (match.result) {
			const played = match.actualTime;
			parts.push(played === null ? 'Played.' : `Played ${multiDay ? '' : 'at '}${at(played)}.`);
		} else {
			if (match.scheduledTime !== null) parts.push(`Scheduled for ${at(match.scheduledTime)}.`);
			if (expected !== null) parts.push(`Expected around ${at(expected)}.`);
			if (parts.length === 0) parts.push('Not played yet.');
		}
		return parts.join(' ');
	});

	const showRp = $derived(match.level === 'qual' && (forecast !== null || match.result !== null));
</script>

<PageHeader title={titleOf(match, bundle.matches)} {meta}>
	{#snippet actions()}
		{#if around.previous}
			<Button
				variant="secondary"
				icon="prev"
				href={matchHref(code, around.previous)}
				aria-label="Previous match, {around.previous.label}"
			>
				{around.previous.label}
			</Button>
		{/if}
		{#if around.next}
			<Button
				variant="secondary"
				iconEnd="next"
				href={matchHref(code, around.next)}
				aria-label="Next match, {around.next.label}"
			>
				{around.next.label}
			</Button>
		{/if}
	{/snippet}
</PageHeader>

<div class="layout">
	<div class="column">
		<MatchScoreCard {match} teams={bundle.teams} {forecast} {followed} eventCode={code}>
			{#snippet extra()}
				<a class="simulate" href={simulate}>Simulate with different teams</a>
			{/snippet}
		</MatchScoreCard>

		{#if match.result && (ranks || oprShifts)}
			<section class="panel">
				<h2 class="sec-title">What this match changed</h2>
				<MatchImpact
					{match}
					teams={bundle.teams}
					{ranks}
					oprs={oprShifts}
					{followed}
					eventCode={code}
				/>
			</section>
		{/if}

		<section class="panel">
			<h2 class="sec-title">Teams</h2>
			<MatchTeams
				{match}
				teams={bundle.teams}
				rankings={bundle.rankings}
				ratings={analysis?.ratings ?? null}
				{followed}
				eventCode={code}
			/>
		</section>
	</div>

	<div class="column">
		{#if stakes}
			<section class="panel">
				<h2 class="sec-title">Chance to finish in the top {stakes.spots}</h2>
				<MatchStakes {stakes} teams={bundle.teams} {followed} eventCode={code} titled />
			</section>
		{/if}
		{#if showRp}
			<section class="panel">
				<h2 class="sec-title">{match.result ? 'Ranking points' : 'Ranking point chances'}</h2>
				<RpChances {forecast} result={match.result} />
			</section>
		{/if}
		{#if match.result}
			<section class="panel">
				<h2 class="sec-title">Score breakdown</h2>
				<MatchBreakdown result={match.result} />
			</section>
		{/if}
	</div>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 400px;
		gap: var(--space-section);
		align-items: start;
	}

	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 36px;
		align-content: start;
		min-width: 0;
	}

	.panel {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-title);
		align-content: start;
		min-width: 0;
	}

	.simulate {
		color: var(--text-2);
	}

	.simulate:hover {
		color: var(--text);
	}

	@media (max-width: 1120px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 36px;
		}
	}

	@media (pointer: coarse) {
		.simulate {
			display: inline-block;
			margin-block: -10px;
			padding-block: 10px;
		}
	}
</style>
