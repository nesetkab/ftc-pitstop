<script lang="ts">
	import type { EventTiming, MatchForecast } from '#lib/analysis/types.ts';
	import type { Match, Team } from '#lib/types.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import ScheduleTable from './ScheduleTable.svelte';
	import TeamPicker from './TeamPicker.svelte';
	import { hasTeam } from './matches.ts';

	interface Props {
		code: string;
		matches: Match[];
		teams: Team[];
		timezone: string;
		forecasts?: Record<string, MatchForecast> | null;
		timing?: EventTiming | null;
		followed?: ReadonlySet<number>;
		byDay?: boolean;
		team?: number | null;
		onteam?: (team: number | null) => void;
	}

	let {
		code,
		matches,
		teams,
		timezone,
		forecasts = null,
		timing = null,
		followed = new Set(),
		byDay = false,
		team = $bindable(null),
		onteam
	}: Props = $props();

	let only = $state(false);

	const ours = $derived.by(() => {
		const selected = team;
		return selected === null ? [] : matches.filter((match) => hasTeam(match, selected));
	});
	const shown = $derived(team !== null && only ? ours : matches);
	const marked = $derived(team !== null ? new Set([team]) : followed);
	const sections = $derived(
		[
			{ title: 'Qualification matches', list: shown.filter((match) => match.level === 'qual') },
			{ title: 'Playoff matches', list: shown.filter((match) => match.level === 'playoff') }
		].filter((section) => section.list.length > 0)
	);
	const names = $derived(new Map(teams.map((entry) => [entry.number, entry.name])));
	const chosen = $derived(teams.find((entry) => entry.number === team) ?? null);
	function pick(number: number) {
		team = team === number ? null : number;
		onteam?.(team);
	}
</script>

<TeamPicker {teams} {followed} bind:team bind:only count={ours.length} {onteam} />

{#if sections.length === 0}
	<EmptyState
		title={chosen
			? `${chosen.number} has no matches in the schedule.`
			: 'Matches show here once the schedule is posted.'}
	/>
{:else}
	{#each sections as section (section.title)}
		<div class="section">
			{#if sections.length > 1 || section.list[0].level === 'playoff'}
				<h2 class="sec-title">{section.title}</h2>
			{/if}
			<ScheduleTable
				{code}
				matches={section.list}
				{names}
				{timezone}
				{forecasts}
				{timing}
				followed={marked}
				{byDay}
				onpick={pick}
			/>
		</div>
	{/each}
{/if}

<style>
	.section {
		display: grid;
		gap: var(--space-title);
		min-width: 0;
	}
</style>
