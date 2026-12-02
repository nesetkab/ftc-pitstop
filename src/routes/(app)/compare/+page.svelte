<script lang="ts">
	import AllianceFit from '#lib/components/compare/AllianceFit.svelte';
	import CompareSections from '#lib/components/compare/CompareSections.svelte';
	import CompareTable from '#lib/components/compare/CompareTable.svelte';
	import HeadToHead from '#lib/components/compare/HeadToHead.svelte';
	import SeasonChart from '#lib/components/compare/SeasonChart.svelte';
	import SharedEvents from '#lib/components/compare/SharedEvents.svelte';
	import SharedMatches from '#lib/components/compare/SharedMatches.svelte';
	import TeamPicker from '#lib/components/compare/TeamPicker.svelte';
	import { compareHref } from '#lib/components/compare/compare.ts';
	import { MAX_FIT } from '#lib/components/compare/fit.ts';
	import { siteTitle } from '#lib/seo.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import { missingTeams } from '#lib/ui/not-found.ts';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Seo from '#lib/ui/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const view = $derived(data.view);
	const paired = $derived(view.teams.length >= 2);
	const names = $derived(view.teams.map((team) => `${team.number} ${team.name}`));
	const title = $derived(
		paired
			? siteTitle(`${view.teams.map((team) => team.number).join(' vs ')}, compare FTC teams`)
			: siteTitle('Compare FTC teams')
	);
	const description = $derived(
		paired
			? `Compare FTC teams ${names.slice(0, -1).join(', ')} and ${names.at(-1)} side by side: aOPR by part, records, head to head, alliance fit and shared events.`
			: 'Compare up to four FTC teams side by side: aOPR by part, records, head to head, alliance fit and shared events.'
	);
	const trended = $derived(paired && data.trend.some((line) => line.points.length > 0));
	const canonical = $derived(
		compareHref(view.teams.map((team) => team.number).toSorted((a, b) => a - b))
	);
</script>

<Seo {title} {description} path={canonical} noindex={!paired} />

<CompareSections teams={data.numbers} />

<PageHeader title="Compare teams" meta="Up to four teams side by side." />

<TeamPicker teams={view.teams} suggestions={data.suggestions} />

{#if data.missing.length > 0}
	<p class="missing" role="status">
		{missingTeams(data.missing)}
	</p>
{/if}

{#if view.teams.length === 0}
	<EmptyState title="Pick two or more teams to compare." />
{:else}
	<div class={['overview', { solo: !paired }]} style:--lead="{1 + view.teams.length / 10}fr">
		<section class="panel" aria-labelledby="season-title">
			<h2 class="sec-title" id="season-title">This season</h2>
			<CompareTable teams={view.teams} rows={view.rows} />
			{#if view.source === 'scout'}
				<p class="note">
					Season aOPR isn't ready yet, so OPR here is each team's best event on FTCScout.
				</p>
			{/if}
		</section>

		{#if paired}
			<div class="side">
				{#if trended}
					<section class="panel" aria-labelledby="trend-title">
						<h2 class="sec-title" id="trend-title">Season aOPR over time</h2>
						<SeasonChart teams={view.teams} lines={data.trend} />
					</section>
				{/if}

				<section class="panel" aria-labelledby="h2h-title">
					<h2 class="sec-title" id="h2h-title">Head to head</h2>
					{#if view.history}
						<HeadToHead pairs={view.pairs} played={view.meetings.length > 0} />
					{:else}
						<EmptyState title="Match history is still loading. Try again in a minute." />
					{/if}
				</section>
			</div>
		{/if}
	</div>

	{#if paired}
		{#if view.fit}
			<section class="panel" aria-labelledby="fit-title">
				<h2 class="sec-title" id="fit-title">Alliance fit</h2>
				<AllianceFit fit={view.fit} />
			</section>
		{:else if view.teams.length > MAX_FIT}
			<p class="note">Alliance fit shows for two or three teams.</p>
		{/if}

		{#if view.history && view.meetings.length > 0}
			<section class="panel" aria-labelledby="matches-title">
				<h2 class="sec-title" id="matches-title">Shared matches</h2>
				<SharedMatches meetings={view.meetings} numbers={data.numbers} />
			</section>
		{/if}

		<section class="panel" aria-labelledby="shared-title">
			<h2 class="sec-title" id="shared-title">Shared events</h2>
			{#if view.shared.length === 0}
				<EmptyState title="These teams have not been at the same event this season." />
			{:else}
				<SharedEvents teams={view.teams} events={view.shared} />
			{/if}
		</section>
	{/if}
{/if}

<style>
	.overview {
		display: grid;
		grid-template-columns: minmax(0, var(--lead)) minmax(0, 1fr);
		gap: var(--space-stack) var(--space-columns);
		align-items: start;
	}

	.overview.solo {
		grid-template-columns: minmax(0, 560px);
	}

	.side {
		display: grid;
		gap: var(--space-stack);
		min-width: 0;
	}

	.panel {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-title);
		align-content: start;
		min-width: 0;
	}

	.missing {
		font-size: 14px;
		color: var(--text-2);
	}

	@media (max-width: 1040px) {
		.overview {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
