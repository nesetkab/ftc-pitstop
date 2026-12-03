<script lang="ts">
	import { fixed, integer, MISSING, record, signed } from '#lib/format/index.ts';
	import { regionName } from '#lib/format/places.ts';
	import type { ChartPoint, TeamPageData } from './team-view.ts';

	interface Props {
		stats: TeamPageData['stats'];
		team?: number;
		trend?: ChartPoint[];
	}

	let { stats, team, trend = [] }: Props = $props();

	const change = $derived(trend.length > 1 ? trend[trend.length - 1].value - trend[0].value : null);
	const worldHref = $derived(team ? `/leaderboards?team=${team}` : undefined);
	const region = $derived(stats.region ? regionName(stats.region.code) : null);
	const regionHref = $derived(
		team && stats.region ? `/leaderboards?region=${stats.region.code}&team=${team}` : undefined
	);
</script>

<dl class="stats">
	<div>
		<dt>Season aOPR</dt>
		<dd>
			{fixed(stats.opr)}
			{#if change !== null}<small>{signed(change)} since first event</small>{/if}
		</dd>
	</div>
	<div>
		<dt>World rank</dt>
		<dd>
			{#if stats.rank !== null && stats.of !== null}
				{#if worldHref}
					<a href={worldHref} title="Find {team} on the leaderboard">{integer(stats.rank)}</a>
				{:else}
					{integer(stats.rank)}
				{/if}
				<small>of {integer(stats.of)}</small>
			{:else}
				{MISSING}
			{/if}
		</dd>
	</div>
	{#if stats.region}
		<div>
			<dt>Rank in <a href="/regions/{stats.region.code}">{region}</a></dt>
			<dd>
				<a href={regionHref} title="Find {team} on the {region} leaderboard"
					>{integer(stats.region.rank)}</a
				>
				<small>of {integer(stats.region.of)}</small>
			</dd>
		</div>
	{/if}
	<div>
		<dt>Qual record</dt>
		<dd>
			{#if stats.record}
				{record(stats.record.wins, stats.record.losses, stats.record.ties)}
				<small>in {stats.events} {stats.events === 1 ? 'event' : 'events'}</small>
			{:else}
				{MISSING}
			{/if}
		</dd>
	</div>
</dl>

<style>
	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 48px;
		margin: 0;
	}

	.stats div {
		display: grid;
		gap: 4px;
		min-width: 0;
	}

	dt {
		font-size: 13px;
		color: var(--text-2);
	}

	dd {
		margin: 0;
		font-size: 26px;
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.01em;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	a {
		color: inherit;
		text-decoration: underline;
		text-decoration-color: var(--line-2);
		text-underline-offset: 4px;
	}

	dt a {
		text-underline-offset: 3px;
	}

	a:hover {
		text-decoration-color: currentColor;
	}

	small {
		margin-left: 2px;
		font-size: 13px;
		font-weight: 500;
		letter-spacing: 0;
		color: var(--text-2);
	}

	@media (max-width: 600px) {
		.stats {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 18px 20px;
		}

		dd {
			font-size: 22px;
		}

		dd small {
			display: block;
			margin: 4px 0 0;
		}
	}
</style>
