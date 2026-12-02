<script lang="ts">
	import { pct } from '#lib/format/pct.ts';
	import type { Team } from '#lib/types.ts';
	import Table from '#lib/ui/Table.svelte';
	import TeamCell from '#lib/ui/TeamCell.svelte';
	import { teamHref } from './matches.ts';
	import type { Stakes } from './stakes.ts';

	interface Props {
		stakes: Stakes;
		teams: Team[];
		followed?: ReadonlySet<number>;
		eventCode?: string;
		titled?: boolean;
	}

	let { stakes, teams, followed = new Set(), eventCode, titled = false }: Props = $props();

	const names = $derived(new Map(teams.map((team) => [team.number, team.name])));
</script>

<Table class="stakes">
	<caption class="visually-hidden">Chance to finish in the top {stakes.spots}</caption>
	<thead>
		<tr>
			<th class="l" scope="col">Team</th>
			<th scope="col">Now</th>
			<th scope="col">If they win</th>
			<th scope="col">If they lose</th>
		</tr>
	</thead>
	<tbody>
		{#each stakes.teams as row (row.team)}
			<tr class:me={followed.has(row.team)}>
				<td class="team">
					<TeamCell
						number={row.team}
						name={names.get(row.team)}
						href={teamHref(row.team, eventCode)}
					/>
				</td>
				<td>{pct(row.now)}</td>
				<td>{pct(row.win)}</td>
				<td>{pct(row.loss)}</td>
			</tr>
		{/each}
	</tbody>
</Table>
{#if !titled}
	<p class="note">Each number is a team's chance to finish in the top {stakes.spots}.</p>
{/if}

<style>
	@media (max-width: 600px) {
		:global(.stakes table.t .team-cell .name) {
			-webkit-line-clamp: 1;
			line-clamp: 1;
		}
	}
</style>
