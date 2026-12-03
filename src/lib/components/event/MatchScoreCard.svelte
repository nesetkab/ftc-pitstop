<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { MatchForecast } from '#lib/analysis/types.ts';
	import { fixed } from '#lib/format/number.ts';
	import { pct } from '#lib/format/pct.ts';
	import type { AllianceColor, Match, Team } from '#lib/types.ts';
	import Brand from '#lib/ui/Brand.svelte';
	import { teamHref } from './matches.ts';

	interface Props {
		match: Match;
		teams: Team[];
		forecast?: MatchForecast | null;
		followed?: ReadonlySet<number>;
		eventCode?: string;
		extra?: Snippet;
	}

	let { match, teams, forecast = null, followed = new Set(), eventCode, extra }: Props = $props();

	const COLORS = ['red', 'blue'] as const;
	const NAMES = { red: 'Red', blue: 'Blue' };

	const names = $derived(new Map(teams.map((team) => [team.number, team.name])));
	const result = $derived(match.result);
	const favorite = $derived<AllianceColor | null>(
		forecast ? (forecast.red.win >= forecast.blue.win ? 'red' : 'blue') : null
	);
	const label = $derived(
		result ? 'Final score' : forecast ? `${match.label} prediction` : 'Alliances'
	);

	function other(color: AllianceColor): AllianceColor {
		return color === 'red' ? 'blue' : 'red';
	}

	function score(color: AllianceColor): string | null {
		if (result) return String(result[color].total);
		if (forecast) return fixed(forecast[color].score, 0);
		return null;
	}

	function state(color: AllianceColor): 'won' | 'lost' | 'even' | 'lean' | null {
		if (result) {
			if (result.winner === null) return 'even';
			return result.winner === color ? 'won' : 'lost';
		}
		if (forecast) return favorite === color ? null : 'lean';
		return null;
	}

	const line = $derived.by(() => {
		if (!forecast || !favorite) return null;
		const chance = pct(forecast[favorite].win);
		const name = NAMES[favorite];
		if (!result) return `${name} has a ${chance} chance to win.`;
		const mine = fixed(forecast[favorite].score, 0);
		const theirs = fixed(forecast[other(favorite)].score, 0);
		if (forecast[favorite].score < forecast[other(favorite)].score) {
			return `${name} had a ${chance} chance to win.`;
		}
		return `${name} was predicted to win ${mine} to ${theirs}, with a ${chance} chance.`;
	});
</script>

<section class="board" aria-label={label}>
	<div class="sides">
		{#each COLORS as color (color)}
			{@const value = score(color)}
			{@const status = state(color)}
			<div class={['side', color, status]}>
				<span class="visually-hidden">
					{NAMES[color]}{#if value !== null}, {value}{/if}{#if status === 'won'}, winner{/if}
				</span>
				<ul class="teams">
					{#each match[color] as entry (entry.team)}
						{@const name = names.get(entry.team)}
						<li>
							<a
								class={['team', { me: followed.has(entry.team) }]}
								href={teamHref(entry.team, eventCode)}
							>
								<b>{entry.team}</b>
								{#if name}<span class="name"><Brand text={name} /></span>{/if}
							</a>
						</li>
					{/each}
				</ul>
				{#if value !== null}
					<p class="score" aria-hidden="true">
						<span class="n">{value}</span>
						{#if !result}<span class="tag">Predicted</span>{/if}
					</p>
				{/if}
			</div>
		{/each}
	</div>
	{#if line || extra}
		<div class="under">
			{#if line}<p class="line">{line}</p>{/if}
			{#if extra}{@render extra()}{/if}
		</div>
	{/if}
</section>

<style>
	.board {
		display: grid;
		gap: 10px;
		container-type: inline-size;
	}

	.sides {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 3px;
		overflow: hidden;
		border-radius: var(--radius-panel);
	}

	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 16px;
		min-height: 104px;
		padding: 16px 20px;
	}

	.side.red {
		background: var(--red-wash);
	}

	.side.blue {
		grid-template-columns: auto minmax(0, 1fr);
		background: var(--blue-wash);
	}

	.blue .score {
		order: -1;
		align-items: flex-start;
	}

	.blue .teams {
		justify-items: end;
		text-align: right;
	}

	.teams {
		display: grid;
		gap: 4px;
		min-width: 0;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		min-width: 0;
		max-width: 100%;
	}

	.team {
		display: flex;
		align-items: baseline;
		gap: 0.4em;
		min-width: 0;
		color: var(--text);
		text-decoration: none;
		white-space: nowrap;
	}

	.team b {
		font-size: 16px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.name {
		min-width: 0;
		overflow: hidden;
		font-size: 14px;
		color: var(--text-2);
		text-overflow: ellipsis;
	}

	.team:hover b,
	.team:hover .name {
		text-decoration: underline;
	}

	.team.me {
		margin: -2px -6px;
		padding: 2px 6px;
		border-radius: var(--radius-chip);
		box-shadow: inset 0 0 0 2px var(--accent);
	}

	.team.me b {
		color: var(--accent);
	}

	.score {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 2px;
	}

	.n {
		font-size: 44px;
		font-weight: 600;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
	}

	.won .n {
		font-weight: 700;
	}

	.red.won .n {
		color: var(--red);
	}

	.blue.won .n {
		color: var(--blue);
	}

	.lost .n,
	.lean .n {
		font-weight: 500;
		color: var(--text-2);
	}

	.lost .teams {
		opacity: 0.75;
	}

	.tag {
		font-size: 12.5px;
		color: var(--text-3);
	}

	.under {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 4px 20px;
		font-size: 14px;
	}

	.line {
		color: var(--text-2);
		text-wrap: pretty;
	}

	@container (max-width: 560px) {
		.sides {
			grid-template-columns: minmax(0, 1fr);
		}

		.side,
		.side.blue {
			grid-template-columns: minmax(0, 1fr) auto;
			min-height: 0;
			padding: 12px 14px;
		}

		.blue .score {
			order: 0;
			align-items: flex-end;
		}

		.blue .teams {
			justify-items: start;
			text-align: left;
		}

		.n {
			font-size: 34px;
		}
	}

	@media (pointer: coarse) {
		.teams {
			gap: 0;
			margin-block: -6px;
		}

		.team {
			padding-block: 6px;
		}

		.team.me {
			margin-block: 0;
		}
	}
</style>
