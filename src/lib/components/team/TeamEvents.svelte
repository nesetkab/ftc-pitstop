<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import Term from '#lib/ui/Term.svelte';
	import { fixed, MISSING, record } from '#lib/format/index.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import Table from '#lib/ui/Table.svelte';
	import { shortRange } from '#lib/format/time.ts';
	import type { TeamEventRow } from './team-view.ts';

	interface Props {
		rows: TeamEventRow[];
		team: number;
	}

	let { rows, team }: Props = $props();

	function recordText(row: TeamEventRow): string {
		return row.record ? record(row.record.wins, row.record.losses, row.record.ties) : MISSING;
	}
</script>

{#if rows.length === 0}
	<EmptyState title="This team has no events this season." />
{:else}
	<Table>
		<thead>
			<tr>
				<th class="l" scope="col">Event</th>
				<th class="l opt" scope="col">Date</th>
				<th scope="col">Rank</th>
				<th scope="col"><Term label="Record" /></th>
				<th scope="col"><Term label="aOPR" /></th>
				<th class="l opt" scope="col">Playoffs</th>
				<th scope="col"><span class="visually-hidden">Scouting report</span></th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.code)}
				<tr>
					<td class="l wrap"><a href="/events/{row.code}"><Brand text={row.name} /></a></td>
					<td class="l opt">{shortRange(row.start, row.end)}</td>
					<td>{row.rank ?? MISSING}</td>
					<td>{recordText(row)}</td>
					<td>{fixed(row.opr)}</td>
					<td class="l wrap wide opt">{row.playoffs ?? MISSING}</td>
					<td><a class="report" href="/events/{row.code}/teams/{team}">Report</a></td>
				</tr>
			{/each}
		</tbody>
	</Table>
{/if}

<style>
	.wide {
		min-width: 14em;
	}

	.report {
		color: var(--text-2);
		text-decoration: underline;
		text-decoration-color: var(--line-2);
		text-underline-offset: 3px;
	}

	.report:hover {
		color: var(--text);
		text-decoration-color: currentColor;
	}
</style>
