<script lang="ts">
	import Arrow from '#lib/ui/Arrow.svelte';
	import Brand from '#lib/ui/Brand.svelte';
	import Term from '#lib/ui/Term.svelte';
	import type { RankedRecord } from '#lib/components/records/records.ts';
	import { integer } from '#lib/format/index.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import Table from '#lib/ui/Table.svelte';
	import {
		INSIGHT_PARTS,
		insightQuery,
		type InsightFilters,
		type InsightPart
	} from './insights.ts';
	import { matchHref } from './matches.ts';

	interface Props {
		code: string;
		rows: RankedRecord[];
		filters: InsightFilters;
		followed?: ReadonlySet<number>;
		names?: ReadonlyMap<number, string>;
	}

	let { code, rows, filters, followed = new Set(), names = new Map() }: Props = $props();

	function sortHref(sort: InsightPart) {
		return `/events/${code}/insights${insightQuery({ ...filters, sort })}`;
	}
</script>

{#if rows.length === 0}
	<EmptyState title="Scores show here once matches are played." />
{:else}
	<Table>
		<caption class="visually-hidden">Highest alliance scores at this event</caption>
		<thead>
			<tr>
				<th class="l" scope="col">Rank</th>
				{#each INSIGHT_PARTS as part (part.key)}
					{@const active = filters.sort === part.key}
					<th
						scope="col"
						class={{ opt: part.key !== 'total' && !active, active }}
						aria-sort={active ? 'descending' : undefined}
					>
						<a class="sort-link" href={sortHref(part.key)} data-sveltekit-noscroll>
							<Term label={part.label} nested /><Arrow
								dir="down"
								class={active ? 'sort-arrow' : 'sort-hint'}
							/>
						</a>
					</th>
				{/each}
				<th class="l fit" scope="col">Alliance</th>
				<th class="l" scope="col">Match</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (`${row.key}:${row.alliance}`)}
				<tr>
					<td class="l">{integer(row.rank)}</td>
					{#each INSIGHT_PARTS as part (part.key)}
						{@const active = filters.sort === part.key}
						<td class={{ opt: part.key !== 'total' && !active, strong: active }}>
							{integer(row[part.key])}
						</td>
					{/each}
					<td class={['l', 'alliance', row.alliance]}>
						<span class="visually-hidden">{row.alliance === 'red' ? 'Red' : 'Blue'}</span>
						<span class="teams">
							{#each row.teams as team (team)}
								<a class={['team', { me: followed.has(team) }]} href="/teams/{team}"
									><b>{team}</b>{#if names.get(team)}<span class="name"
											><Brand text={names.get(team) ?? ''} /></span
										>{/if}</a
								>
							{/each}
						</span>
					</td>
					<td class="l">
						<a class="match" href={matchHref(code, row)}>{row.label}</a>
						<span class="faint opp">vs {integer(row.opponent)}</span>
					</td>
				</tr>
			{/each}
		</tbody>
	</Table>
{/if}

<style>
	th.active {
		color: var(--text);
	}

	td.strong {
		font-weight: 600;
	}

	.fit,
	td.alliance {
		width: 1%;
	}

	td.alliance.red {
		background: var(--red-wash);
	}

	td.alliance.blue {
		background: var(--blue-wash);
	}

	.teams {
		display: flex;
		gap: 16px;
	}

	.team {
		color: var(--text);
	}

	.team b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.name {
		margin-left: 6px;
		font-size: 13px;
		color: var(--text-2);
	}

	.team.me b {
		color: var(--accent);
	}

	.team.me {
		margin: -3px -6px;
		padding: 3px 6px;
		border-radius: var(--radius-chip);
		box-shadow: inset 0 0 0 2px var(--accent);
	}

	.match {
		font-weight: 600;
	}

	.opp {
		margin-left: 6px;
		font-size: 12.5px;
	}

	@media (max-width: 1100px) {
		.name {
			display: none;
		}
	}

	@media (max-width: 600px) {
		.opp {
			display: none;
		}

		.teams {
			gap: 12px;
		}
	}
</style>
