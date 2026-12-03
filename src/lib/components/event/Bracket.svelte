<script lang="ts">
	import { time } from '#lib/format/time.ts';
	import { SIZES, layoutBracket } from './bracket-layout.ts';
	import {
		finalsStatus,
		type BracketMatchView,
		type BracketView,
		type SlotView
	} from './bracket.ts';

	interface Props {
		code: string;
		bracket: BracketView;
		timezone: string;
		followed?: ReadonlySet<number>;
	}

	let { code, bracket, timezone, followed = new Set() }: Props = $props();

	const layout = $derived(layoutBracket(bracket));
	const status = $derived(finalsStatus(bracket));
	const gameWidth = SIZES.game;

	function href(key: string | null) {
		return key ? `/events/${code}/matches/${key}` : undefined;
	}

	function gameColor(winner: number | null) {
		if (winner === null) return undefined;
		return winner === 0 ? 'red' : 'blue';
	}

	function place(x: number, y: number) {
		return `--x: ${x}px; --y: ${y}px;`;
	}
</script>

{#snippet teamList(teams: number[], source: string)}
	<span class="teams">
		{#if teams.length > 0}
			{#each teams as team (team)}
				<span class={['num', { me: followed.has(team) }]}>{team}</span>
			{/each}
		{:else}
			<span class="source">{source}</span>
		{/if}
	</span>
{/snippet}

{#snippet slot(side: SlotView, color: 'red' | 'blue', match: BracketMatchView)}
	<div class={['slot', color, { won: side.won, lost: match.played && !side.won }]}>
		<span class="visually-hidden"
			>{color === 'red' ? 'Red' : 'Blue'}{side.seed === null ? '' : `, alliance ${side.seed}`}</span
		>
		<span class="seed" aria-hidden="true">{side.seed === null ? '' : `A${side.seed}`}</span>
		{@render teamList(side.teams, side.source)}
		<span class="score"
			>{side.score ?? ''}{#if side.won}<span class="visually-hidden">, won</span>{/if}</span
		>
	</div>
{/snippet}

<div class="bracket" aria-label="Playoff bracket" role="group">
	<div class="scroll">
		<div
			class="canvas"
			style="--w: {layout.width}px; --h: {layout.height}px; --box: {layout.box}px; --box-h: {layout.boxHeight}px; --head: {SIZES.head}px; --row: {SIZES.row}px; --finals-head: {layout
				.finals.head}px; --game: {gameWidth}px;"
		>
			<svg
				class="lines"
				width={layout.width}
				height={layout.height}
				viewBox="0 0 {layout.width} {layout.height}"
				aria-hidden="true"
			>
				{#each layout.lines as line (line.d)}
					<path d={line.d} class={{ done: line.done }} />
				{/each}
			</svg>

			{#each layout.sections as section (section.id)}
				<section class={['part', section.id]} aria-label={section.title}>
					<h3 class="part-title" style={place(0, section.y)}>{section.title}</h3>
					{#each section.rounds as round (round.round)}
						<div class="round" style="order: {round.order};">
							<h4 class="round-title" style={place(round.x, round.y)}>{round.title}</h4>
							<p class="round-label" aria-hidden="true">{round.label}</p>
							<ul class="round-matches">
								{#each round.matches as { match, x, y } (match.series)}
									<li class="box" data-series={match.series} style={place(x, y)}>
										<div class="head">
											<svelte:element
												this={match.key ? 'a' : 'span'}
												class={['label', match.winner]}
												href={href(match.key)}
											>
												{match.label}
											</svelte:element>
											{#if !match.played && match.time !== null}
												<span class="when">{time(match.time, timezone)}</span>
											{/if}
										</div>
										{@render slot(match.red, 'red', match)}
										{@render slot(match.blue, 'blue', match)}
									</li>
								{/each}
							</ul>
						</div>
					{/each}
				</section>
			{/each}

			<section class="part finals" aria-label="Finals">
				<h3 class="part-title" style={place(layout.finals.x, layout.finals.titleY)}>Finals</h3>
				<table
					class="series"
					style="{place(layout.finals.x, layout.finals.y)} --finals-w: {layout.finals.width}px;"
				>
					<colgroup>
						<col />
						{#each bracket.finals.games as game (game.label)}
							<col class="game-col" />
						{/each}
					</colgroup>
					<thead>
						<tr>
							<th scope="colgroup" colspan={bracket.finals.games.length + 1} class="series-head">
								<span class="games">
									{#each bracket.finals.games as game (game.label)}
										<span class="game">
											<svelte:element
												this={game.key ? 'a' : 'span'}
												class={['label', gameColor(game.winner)]}
												href={href(game.key)}
											>
												{game.label}
											</svelte:element>
											{#if game.ifNeeded}
												<span class="when">If needed</span>
											{:else if !game.played && game.time !== null}
												<span class="when">{time(game.time, timezone)}</span>
											{/if}
										</span>
									{/each}
								</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{#each bracket.finals.alliances as side, index (index)}
							<tr
								class={{
									red: index === 0,
									blue: index === 1,
									champion: side.champion,
									finalist: bracket.champion !== null && !side.champion
								}}
							>
								<th scope="row" class="side">
									<span class="side-inner">
										<span class="seed">
											{#if side.seed !== null}
												<span class="visually-hidden">Alliance {side.seed}</span>
												<span aria-hidden="true">A{side.seed}</span>
											{/if}
										</span>
										{@render teamList(side.teams, side.source)}
									</span>
								</th>
								{#each bracket.finals.games as game (game.label)}
									<td
										class={[
											'game-score',
											{
												won: game.winner === index,
												lost: game.winner !== null && game.winner !== index
											}
										]}
									>
										<span class="visually-hidden">{game.label} </span>{game.scores[index] ??
											''}{#if game.winner === index}<span class="visually-hidden">, won</span>{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		</div>
	</div>
	{#if status}
		<p class="result">{status}</p>
	{/if}
</div>

<style>
	.bracket {
		display: grid;
		gap: 12px;
		min-width: 0;
	}

	.scroll {
		overflow-x: auto;
		scroll-snap-type: x proximity;
		padding-bottom: 6px;
	}

	.canvas {
		position: relative;
		width: var(--w);
		height: var(--h);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	.lines {
		position: absolute;
		inset: 0;
		overflow: visible;
		pointer-events: none;
	}

	.lines path {
		fill: none;
		stroke: var(--line-2);
		stroke-width: 1.5;
	}

	.lines path.done {
		stroke: var(--text-3);
	}

	.part-title,
	.round-title,
	.box,
	.series {
		position: absolute;
		top: var(--y);
		left: var(--x);
	}

	.part-title {
		margin: 0;
		font-size: 15px;
		font-weight: 600;
		line-height: 22px;
		white-space: nowrap;
	}

	.round-title {
		margin: 0;
		font-size: 12.5px;
		font-weight: 400;
		line-height: 18px;
		letter-spacing: normal;
		color: var(--text-3);
		white-space: nowrap;
		scroll-snap-align: start;
	}

	.round-label {
		display: none;
	}

	.round-matches {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.box {
		display: grid;
		grid-template-rows: var(--head) var(--row) var(--row);
		width: var(--box);
		height: var(--box-h);
		overflow: hidden;
		border-radius: var(--radius-panel);
		background: var(--bg);
		box-shadow: 0 0 0 1px var(--line);
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 0 10px;
		font-size: 12.5px;
		color: var(--text-2);
	}

	.label {
		font-weight: 600;
		color: var(--text);
		text-decoration: none;
	}

	.label.red {
		color: var(--red);
	}

	.label.blue {
		color: var(--blue);
	}

	a.label:hover {
		text-decoration: underline;
	}

	@media (pointer: coarse) {
		a.label::after {
			content: '';
			position: absolute;
			inset: 0;
		}
	}

	.slot {
		display: grid;
		grid-template-columns: 20px minmax(0, 1fr) auto;
		gap: 8px;
		align-items: center;
		padding: 0 10px;
	}

	.red :is(th, td),
	.slot.red {
		background: var(--red-wash);
	}

	.blue :is(th, td),
	.slot.blue {
		background: var(--blue-wash);
	}

	.seed {
		font-size: 12.5px;
		color: var(--text-2);
		white-space: nowrap;
	}

	.teams {
		display: flex;
		gap: 10px;
		min-width: 0;
		overflow: hidden;
	}

	.num {
		font-weight: 600;
		color: var(--text);
		white-space: nowrap;
	}

	.num.me {
		margin: -2px -5px;
		padding: 2px 5px;
		border-radius: var(--radius-chip);
		box-shadow: inset 0 0 0 2px var(--accent);
		color: var(--accent);
	}

	.source {
		overflow: hidden;
		font-size: 13px;
		color: var(--text-2);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.score {
		min-width: 28px;
		text-align: right;
		color: var(--text-2);
	}

	.won .score {
		font-weight: 700;
	}

	.red.won .score {
		color: var(--red);
	}

	.blue.won .score {
		color: var(--blue);
	}

	.lost .teams,
	.lost .seed {
		opacity: 0.6;
	}

	.series {
		width: var(--finals-w);
		overflow: hidden;
		table-layout: fixed;
		border-collapse: separate;
		border-spacing: 0;
		border-radius: var(--radius-panel);
		background: var(--bg);
		box-shadow: 0 0 0 1px var(--line);
	}

	.game-col {
		width: var(--game);
	}

	.series thead tr {
		height: var(--finals-head);
	}

	.series tbody tr {
		height: var(--row);
	}

	.series th,
	.series td {
		padding: 0 10px;
	}

	.series thead th {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--text-2);
		text-align: left;
		white-space: nowrap;
		vertical-align: middle;
	}

	.games {
		display: flex;
		gap: 16px;
	}

	.game {
		display: flex;
		gap: 8px;
		align-items: baseline;
	}

	.game:only-child {
		flex: 1;
		justify-content: space-between;
	}

	.side {
		font-weight: 400;
		text-align: left;
	}

	.side-inner {
		display: grid;
		grid-template-columns: 20px minmax(0, 1fr);
		gap: 8px;
		align-items: center;
	}

	.game-score {
		text-align: right;
		color: var(--text-2);
	}

	.game-score.won {
		font-weight: 700;
	}

	.red .game-score.won {
		color: var(--red);
	}

	.blue .game-score.won {
		color: var(--blue);
	}

	.champion .side .seed {
		color: var(--text);
		font-weight: 600;
	}

	.finalist .teams,
	.finalist .seed {
		opacity: 0.6;
	}

	.result {
		margin: 0;
		font-size: 14px;
		color: var(--text-2);
	}

	@media (max-width: 600px) {
		.scroll {
			overflow: visible;
			padding-bottom: 0;
		}

		.canvas {
			display: flex;
			flex-direction: column;
			gap: 24px;
			width: auto;
			height: auto;
		}

		.lines,
		.part:not(.finals) .part-title {
			display: none;
		}

		.part:not(.finals) {
			display: contents;
		}

		.round,
		.finals {
			display: grid;
			gap: 8px;
		}

		.finals {
			order: 999;
		}

		.part-title,
		.series {
			position: static;
		}

		.round-title {
			top: 0;
			left: 0;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.round-label {
			display: block;
			margin: 0;
			font-size: 15px;
			font-weight: 600;
			line-height: 22px;
		}

		.round-matches {
			display: grid;
			gap: 8px;
		}

		.box {
			position: relative;
			inset: auto;
			width: auto;
		}

		.series {
			width: 100%;
		}
	}
</style>
