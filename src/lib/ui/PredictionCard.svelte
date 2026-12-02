<script lang="ts" module>
	export type PredictionTeam = { number: number; name?: string | null };
	export type PredictionSide = {
		teams: PredictionTeam[];
		win: number | null;
		score: number | null;
	};
</script>

<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import './score-table.css';
	import Term from './Term.svelte';
	import { fixed } from '#lib/format/number.ts';
	import { pct } from '#lib/format/pct.ts';
	import AllianceChip from './AllianceChip.svelte';
	import Skeleton from './Skeleton.svelte';
	import TeamChip from './TeamChip.svelte';

	interface Props {
		red: PredictionSide;
		blue: PredictionSide;
		me?: number;
		compact?: boolean;
		caption?: string;
		loading?: boolean;
		teamHref?: (team: number) => string;
	}

	let {
		red,
		blue,
		me,
		compact = false,
		caption = 'Prediction',
		loading = false,
		teamHref
	}: Props = $props();

	const sides = $derived([
		{ alliance: 'red' as const, side: red, lean: (blue.win ?? 0) > (red.win ?? 0) },
		{ alliance: 'blue' as const, side: blue, lean: (red.win ?? 0) > (blue.win ?? 0) }
	]);
</script>

<div class={['score-table', 'pred', { compact }]}>
	<table aria-busy={loading}>
		<caption class="visually-hidden">{caption}</caption>
		<colgroup>
			{#if !compact}
				<col class="alliance" />
			{/if}
			<col />
			<col class="num" />
			<col class="num" />
		</colgroup>
		<thead>
			<tr>
				{#if !compact}
					<th scope="col">Alliance</th>
				{/if}
				<th scope="col">{compact ? 'Alliance' : 'Teams'}</th>
				<th scope="col" class="right">{compact ? 'Win' : 'Win chance'}</th>
				<th scope="col" class="right"
					>{#if compact}<Term label="Pred." />{:else}Predicted{/if}</th
				>
			</tr>
		</thead>
		<tbody>
			{#each sides as { alliance, side, lean } (alliance)}
				<tr>
					{#if !compact}
						<td><AllianceChip {alliance} /></td>
					{/if}
					<td>
						<div class="teams">
							{#if compact}
								<span class={['side-name', alliance]}>{alliance === 'red' ? 'Red' : 'Blue'}</span>
							{/if}
							{#each side.teams as team (team.number)}
								{#if compact}
									<TeamChip
										number={team.number}
										{alliance}
										me={team.number === me}
										href={teamHref?.(team.number)}
									/>
								{:else}
									<span class="team">
										<b>{team.number}</b>
										{#if team.name}
											<span class="name"><Brand text={team.name} /></span>
										{/if}
									</span>
								{/if}
							{/each}
						</div>
					</td>
					{#if loading}
						<td class="v"><Skeleton width="2.75em" height="0.9em" /></td>
						<td class="v"><Skeleton width="2em" height="0.9em" /></td>
					{:else}
						<td class={['v', { lean }]}>{pct(side.win)}</td>
						<td class={['v', { lean }]}>{fixed(side.score, 0)}</td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.teams {
		flex-wrap: wrap;
		gap: 4px 14px;
	}

	.compact col.num {
		width: 68px;
	}

	.v :global(.sk) {
		margin-left: auto;
	}

	.compact td {
		padding-block: 12px;
	}

	.compact .teams {
		align-items: center;
		gap: 6px;
	}

	.side-name {
		width: 2.6em;
		font-size: var(--fs-sm);
		font-weight: 500;
	}

	.side-name.red {
		color: var(--red);
	}

	.side-name.blue {
		color: var(--blue);
	}

	.compact .v {
		font-size: 18px;
	}

	@media (max-width: 760px) {
		col.num {
			width: 76px;
		}

		.compact col.num {
			width: 60px;
		}

		th {
			white-space: nowrap;
		}

		td {
			padding-block: 10px;
		}

		.pred:not(.compact) .teams {
			flex-flow: column nowrap;
			gap: 2px;
		}

		.team {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
	}
</style>
