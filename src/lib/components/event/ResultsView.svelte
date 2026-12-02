<script lang="ts">
	import type { Match, Team } from '#lib/types.ts';
	import Arrow from '#lib/ui/Arrow.svelte';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import MatchCards from '#lib/ui/MatchCards.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import ResultsTable from './ResultsTable.svelte';
	import TeamPicker from './TeamPicker.svelte';
	import { hasTeam, matchCard } from './matches.ts';

	type Order = 'asc' | 'desc';
	type Mode = 'matches' | 'points';

	interface Props {
		code: string;
		matches: Match[];
		teams: Team[];
		followed?: ReadonlySet<number>;
		order?: Order;
		team?: number | null;
		onteam?: (team: number | null) => void;
	}

	let {
		code,
		matches,
		teams,
		followed = new Set(),
		order = $bindable('asc'),
		team = $bindable(null),
		onteam
	}: Props = $props();

	let only = $state(false);
	let mode = $state<Mode>('matches');

	const MODES = [
		{ value: 'matches', label: 'Matches' },
		{ value: 'points', label: 'Points' }
	] as const;

	const played = $derived(matches.filter((match) => match.result !== null));
	const ours = $derived.by(() => {
		const selected = team;
		return selected === null ? [] : played.filter((match) => hasTeam(match, selected));
	});
	const shown = $derived(team !== null && only ? ours : played);
	const marked = $derived(team !== null ? new Set([team]) : followed);
	const names = $derived(new Map(teams.map((entry) => [entry.number, entry.name])));
	const sections = $derived.by(() => {
		const list = [
			{ title: 'Qualification matches', list: shown.filter((match) => match.level === 'qual') },
			{ title: 'Playoff matches', list: shown.filter((match) => match.level === 'playoff') }
		].filter((section) => section.list.length > 0);
		return order === 'asc'
			? list
			: list.map((section) => ({ ...section, list: [...section.list].reverse() })).reverse();
	});
	const chosen = $derived(teams.find((entry) => entry.number === team) ?? null);

	function pick(number: number) {
		team = team === number ? null : number;
		onteam?.(team);
	}

	function flip() {
		order = order === 'asc' ? 'desc' : 'asc';
	}
</script>

<div class="bar">
	<TeamPicker {teams} {followed} bind:team bind:only count={ours.length} {onteam} />
	<div class="view">
		{#if mode === 'matches'}
			<button type="button" class="sort" onclick={flip}>
				{order === 'asc' ? 'Oldest first' : 'Newest first'}
				<Arrow dir={order === 'asc' ? 'up' : 'down'} />
			</button>
		{/if}
		<Segmented label="Show" options={MODES} value={mode} onselect={(value) => (mode = value)} />
	</div>
</div>

{#if shown.length === 0}
	<EmptyState title={chosen ? `${chosen.number} has not played yet.` : 'No results yet.'} />
{:else if mode === 'points'}
	<ResultsTable {code} matches={shown} followed={marked} bind:order onpick={pick} />
{:else}
	{#each sections as section (section.title)}
		<div class="section">
			{#if sections.length > 1 || section.list[0].level === 'playoff'}
				<h2 class="sec-title">{section.title}</h2>
			{/if}
			<MatchCards
				items={section.list.map((match) => matchCard(match, { code, names, followed: marked }))}
				label={section.title}
				onpick={pick}
			/>
		</div>
	{/each}
{/if}

<style>
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 24px;
	}

	.view {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.sort {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: var(--control-h);
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-2);
		font: inherit;
		font-size: 14px;
	}

	.sort:hover {
		color: var(--text);
	}

	@media (max-width: 600px) {
		.view {
			flex: 1 1 100%;
		}

		.view > :global(:last-child) {
			margin-left: auto;
		}
	}

	@media (pointer: coarse) {
		.sort {
			min-height: 40px;
		}
	}

	.section {
		display: grid;
		gap: var(--space-title);
		min-width: 0;
	}
</style>
