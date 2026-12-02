<script lang="ts">
	import { oprTerm } from '#lib/format/glossary.ts';
	import Term from '#lib/ui/Term.svelte';
	import type { TeamRating } from '#lib/analysis/types.ts';
	import { fixed } from '#lib/format/number.ts';
	import { record } from '#lib/format/record.ts';
	import { PART_LABELS } from '#lib/game/biobuzz.ts';
	import type { Match, Ranking, Team } from '#lib/types.ts';
	import Table from '#lib/ui/Table.svelte';
	import TeamCell from '#lib/ui/TeamCell.svelte';
	import { teamHref } from './matches.ts';

	interface Props {
		match: Match;
		teams: Team[];
		rankings: Ranking[];
		ratings?: TeamRating[] | null;
		followed?: ReadonlySet<number>;
		eventCode?: string;
	}

	let { match, teams, rankings, ratings = null, followed = new Set(), eventCode }: Props = $props();

	const NAMES = { red: 'Red', blue: 'Blue' };

	const names = $derived(new Map(teams.map((team) => [team.number, team.name])));
	const ranks = $derived(new Map(rankings.map((row) => [row.team, row])));
	const rated = $derived(ratings ? new Map(ratings.map((rating) => [rating.team, rating])) : null);
	const rows = $derived(
		(['red', 'blue'] as const).flatMap((color) =>
			match[color].map((entry) => ({ color, team: entry.team, surrogate: entry.surrogate }))
		)
	);
</script>

<Table class="match-teams">
	<caption class="visually-hidden">Teams in this match</caption>
	<thead>
		<tr>
			<th class="l" scope="col">Team</th>
			{#if rated}
				<th scope="col"><Term label="aOPR" /></th>
				<th scope="col"><Term label={PART_LABELS.auto} term={oprTerm(PART_LABELS.auto)} /></th>
				<th class="opt" scope="col"
					><Term label={PART_LABELS.hive} term={oprTerm(PART_LABELS.hive)} /></th
				>
				<th class="opt" scope="col"
					><Term label={PART_LABELS.park} term={oprTerm(PART_LABELS.park)} /></th
				>
				<th class="opt" scope="col"><Term label="Avg tips" /></th>
				<th class="opt" scope="col">Matches</th>
			{:else}
				<th scope="col">Rank</th>
				<th scope="col"><Term label="RS" /></th>
				<th scope="col"><Term label="Record" /></th>
				<th class="opt" scope="col"><Term label="Avg tips" /></th>
				<th class="opt" scope="col">Matches</th>
			{/if}
		</tr>
	</thead>
	<tbody>
		{#each rows as row (row.team)}
			{@const rating = rated?.get(row.team)}
			{@const ranking = ranks.get(row.team)}
			<tr class:me={followed.has(row.team)}>
				<td class={['team', row.color]}>
					<span class="visually-hidden">{NAMES[row.color]}</span>
					<TeamCell
						number={row.team}
						name={names.get(row.team)}
						href={teamHref(row.team, eventCode)}
					/>
					{#if row.surrogate}
						<span class="faint surrogate">surrogate</span>
					{/if}
				</td>
				{#if rated}
					<td>{fixed(rating?.opr)}</td>
					<td>{fixed(rating?.parts.auto)}</td>
					<td class="opt">{fixed(rating?.parts.hive)}</td>
					<td class="opt">{fixed(rating?.parts.park)}</td>
					<td class="opt">{fixed(rating?.parts.tips, 2)}</td>
					<td class="opt">{rating?.matches ?? '—'}</td>
				{:else}
					<td>{ranking?.rank ?? '—'}</td>
					<td>{fixed(ranking?.rs, 2)}</td>
					<td>{ranking ? record(ranking.wins, ranking.losses, ranking.ties) : '—'}</td>
					<td class="opt">{fixed(ranking?.avgTips)}</td>
					<td class="opt">{ranking?.played ?? '—'}</td>
				{/if}
			</tr>
		{/each}
	</tbody>
</Table>

<style>
	.red :global(b) {
		color: var(--red);
	}

	.blue :global(b) {
		color: var(--blue);
	}

	.surrogate {
		margin-left: 6px;
		font-size: 12.5px;
	}

	@media (max-width: 600px) {
		:global(.match-teams table.t .team-cell .name) {
			-webkit-line-clamp: 1;
			line-clamp: 1;
		}
	}
</style>
