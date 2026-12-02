<script lang="ts">
	import Term from '#lib/ui/Term.svelte';
	import { fixed } from '#lib/format/number.ts';
	import type { Ranking, Team } from '#lib/types.ts';
	import Table from '#lib/ui/Table.svelte';
	import TeamCell from '#lib/ui/TeamCell.svelte';
	import { teamHref } from './matches.ts';
	import type { RpCounts } from './standings.ts';

	interface Props {
		rp: Record<number, RpCounts>;
		rankings: Ranking[];
		teams: Team[];
		followed?: ReadonlySet<number>;
		eventCode?: string;
	}

	let { rp, rankings, teams, followed = new Set(), eventCode }: Props = $props();

	const share = (rate: number) => `${Math.round(rate * 100)}%`;

	const names = $derived(new Map(teams.map((team) => [team.number, team.name])));
	const rows = $derived(
		rankings.flatMap((row) => {
			const counts = rp[row.team];
			if (!counts || counts.played === 0) return [];
			const rate = (value: number) => value / counts.played;
			return [
				{
					rank: row.rank,
					team: row.team,
					name: names.get(row.team) ?? row.name,
					rs: row.rs,
					win: rate(counts.wins),
					swarm: rate(counts.swarm),
					pollinator1: rate(counts.pollinator1),
					pollinator2: rate(counts.pollinator2),
					bonus: rate(counts.swarm + counts.pollinator1 + counts.pollinator2)
				}
			];
		})
	);

	const RATES = ['win', 'swarm', 'pollinator1', 'pollinator2'] as const;

	const leads = $derived(
		new Map(
			RATES.map((key) => {
				const top = Math.max(0, ...rows.map((row) => row[key]));
				return [key, rows.length > 1 && top > 0 ? share(top) : null];
			})
		)
	);
</script>

<Table class="ranked rp">
	<caption class="visually-hidden">Where ranking points came from</caption>
	<thead>
		<tr>
			<td></td>
			<td></td>
			<td class="opt"></td>
			<td></td>
			<td></td>
			<th colspan="2" scope="colgroup" class="group">Pollinator</th>
			<td class="opt"></td>
		</tr>
		<tr>
			<th class="l rank" scope="col">Rank</th>
			<th class="l" scope="col">Team</th>
			<th class="opt" scope="col"><Term label="RS" /></th>
			<th scope="col">Won</th>
			<th scope="col"><Term label="Swarm" /></th>
			<th scope="col">
				<span class="visually-hidden">Pollinator </span><Term label="1" term="Poll. 1" />
			</th>
			<th scope="col">
				<span class="visually-hidden">Pollinator </span><Term label="2" term="Poll. 2" />
			</th>
			<th class="opt" scope="col"><Term label="Bonus RS" /></th>
		</tr>
	</thead>
	<tbody>
		{#each rows as row (row.team)}
			<tr class:me={followed.has(row.team)}>
				<td class="l rank">{row.rank}</td>
				<td class="team">
					<TeamCell number={row.team} name={row.name} href={teamHref(row.team, eventCode)} />
				</td>
				<td class="opt">{fixed(row.rs, 2)}</td>
				{#each RATES as key (key)}
					{@const text = share(row[key])}
					{@const lead = text === leads.get(key)}
					<td class="chance" class:lead
						>{text}{#if lead}<span class="visually-hidden">, best</span>{/if}</td
					>
				{/each}
				<td class="opt">{fixed(row.bonus, 2)}</td>
			</tr>
		{/each}
	</tbody>
</Table>

<style>
	td.chance {
		color: var(--text-2);
	}

	td.lead {
		color: var(--text);
		font-weight: 650;
	}
</style>
