<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { AllianceColor } from '#lib/types.ts';
	import Brand from './Brand.svelte';

	export type MatchCardTeam = {
		team: number;
		name?: string | null;
		href?: string;
		me?: boolean;
		dim?: boolean;
	};

	export type MatchCard = {
		key: string;
		label: string;
		href?: string;
		sub?: string | null;
		red: MatchCardTeam[];
		blue: MatchCardTeam[];
		pending?: { red: string | null; blue: string | null };
		score?: { red: number | string; blue: number | string } | null;
		winner?: AllianceColor | 'tie' | null;
		predicted?: boolean;
		ours?: boolean;
		caption?: { text: string; href?: string } | null;
	};
</script>

<script lang="ts">
	interface Props {
		items: MatchCard[];
		label: string;
		extra?: Snippet<[MatchCard]>;
		onpick?: (team: number) => void;
	}

	let { items, label, extra, onpick }: Props = $props();

	const COLORS = ['red', 'blue'] as const;
	const NAMES = { red: 'Red', blue: 'Blue' };

	function lost(item: MatchCard, color: AllianceColor): boolean {
		return !item.predicted && item.winner != null && item.winner !== 'tie' && item.winner !== color;
	}

	function won(item: MatchCard, color: AllianceColor): boolean {
		return !item.predicted && item.winner === color;
	}

	function spoken(item: MatchCard): string {
		if (!item.score) return '';
		const prefix = item.predicted ? 'Predicted ' : '';
		return `${prefix}Red ${item.score.red}, Blue ${item.score.blue}`;
	}
</script>

<div class="frame">
	<ol class={['cards', { extra }]} aria-label={label}>
		{#each items as item (item.key)}
			{@const winner = item.predicted ? null : (item.winner ?? null)}
			<li class={['card', { ours: item.ours, captioned: item.caption }]}>
				{#if item.caption}
					<svelte:element
						this={item.caption.href ? 'a' : 'span'}
						class="caption"
						href={item.caption.href}><Brand text={item.caption.text} /></svelte:element
					>
				{/if}
				<div class="head">
					<svelte:element
						this={item.href ? 'a' : 'span'}
						class={['label', winner !== 'tie' && winner]}
						href={item.href}>{item.label}</svelte:element
					>
					{#if item.sub}
						<span class="sub">{item.sub}</span>
					{/if}
				</div>
				<div class={['score', { predicted: item.predicted }]}>
					{#if item.score}
						<span class="visually-hidden">{spoken(item)}</span>
						<span aria-hidden="true" class="pair">
							<span class={['n', 'red', { won: won(item, 'red') }]}>{item.score.red}</span><span
								class="dash">–</span
							><span class={['n', 'blue', { won: won(item, 'blue') }]}>{item.score.blue}</span>
						</span>
					{/if}
				</div>
				{#each COLORS as color (color)}
					<div class={['alliance', color, { lost: lost(item, color) }]}>
						<span class="visually-hidden">{NAMES[color]}</span>
						{#if item[color].length === 0}
							<span class="pending">{item.pending?.[color] ?? 'To be decided'}</span>
						{:else}
							{#each item[color] as entry (entry.team)}
								{#if onpick}
									<span class={['team', { me: entry.me, dim: entry.dim }]}>
										<button type="button" class="num pick" onclick={() => onpick(entry.team)}
											>{entry.team}</button
										>
										{#if entry.name}
											<svelte:element
												this={entry.href ? 'a' : 'span'}
												class="name"
												href={entry.href}>{entry.name}</svelte:element
											>
										{/if}
									</span>
								{:else}
									<svelte:element
										this={entry.href ? 'a' : 'span'}
										class={['team', { me: entry.me, dim: entry.dim }]}
										href={entry.href}
									>
										<span class="num">{entry.team}</span>
										{#if entry.name}
											<span class="name">{entry.name}</span>
										{/if}
									</svelte:element>
								{/if}
							{/each}
						{/if}
						{#if item.score}
							<span
								class={['own', { won: won(item, color), predicted: item.predicted }]}
								aria-hidden="true">{item.score[color]}</span
							>
						{/if}
					</div>
				{/each}
				{#if extra}
					<div class="more">{@render extra(item)}</div>
				{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.frame {
		container-type: inline-size;
	}

	.cards {
		display: grid;
		grid-template-columns: 4.75rem 6.5rem minmax(0, 1fr) minmax(0, 1fr);
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--line);
		font-variant-numeric: tabular-nums;
	}

	.cards.extra {
		grid-template-columns: 4.75rem 6.5rem minmax(0, 1fr) minmax(0, 1fr) auto;
	}

	.card {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		border-bottom: 1px solid var(--line);
	}

	.card.ours .head {
		box-shadow: inset 3px 0 var(--accent);
	}

	.card.ours .head,
	.card.ours .score {
		background: var(--accent-wash);
	}

	.head {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1px;
		min-width: 0;
		padding: 7px 10px;
	}

	.label {
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}

	a.label:hover {
		text-decoration: underline;
	}

	.label.red {
		color: var(--red);
	}

	.label.blue {
		color: var(--blue);
	}

	.sub {
		overflow: hidden;
		font-size: var(--fs-sm);
		color: var(--text-2);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.score {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 7px 8px;
		font-size: 15px;
		white-space: nowrap;
	}

	.pair {
		display: inline-flex;
		align-items: baseline;
	}

	.n {
		min-width: 3ch;
		color: var(--text-2);
	}

	.n.red {
		text-align: right;
	}

	.n.blue {
		text-align: left;
	}

	.dash {
		padding-inline: 3px;
		color: var(--text-3);
	}

	.n.won {
		font-weight: 700;
	}

	.n.won.red {
		color: var(--red);
	}

	.n.won.blue {
		color: var(--blue);
	}

	.predicted .n,
	.predicted .dash {
		color: var(--text-3);
	}

	.alliance {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		align-items: center;
		gap: 12px;
		min-width: 0;
		padding: 6px 12px;
	}

	.alliance.red {
		background: var(--red-tint);
	}

	.alliance.blue {
		background: var(--blue-tint);
	}

	.alliance + .alliance {
		box-shadow: inset 1px 0 var(--bg);
	}

	.team {
		display: flex;
		flex-direction: column;
		min-width: 0;
		color: var(--text);
		text-decoration: none;
	}

	.num {
		align-self: flex-start;
		font-weight: 600;
	}

	.name {
		overflow: hidden;
		font-size: var(--fs-sm);
		color: var(--text-2);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	a.team:hover .num,
	.pick:hover,
	a.name:hover {
		text-decoration: underline;
	}

	.pick {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	a.name {
		text-decoration: none;
	}

	.team.me {
		margin: -3px -6px;
		padding: 3px 6px;
		border-radius: var(--radius-chip);
		box-shadow: inset 0 0 0 2px var(--accent);
	}

	.me .num {
		color: var(--accent);
	}

	.caption {
		grid-column: 1 / -1;
		overflow: hidden;
		padding: 7px 10px 3px;
		font-size: var(--fs-sm);
		color: var(--text-2);
		text-decoration: none;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	a.caption:hover {
		color: var(--text);
		text-decoration: underline;
	}

	.dim,
	.lost .team,
	.lost .pending {
		opacity: 0.6;
	}

	.pending {
		font-size: 13px;
		color: var(--text-2);
	}

	.own {
		display: none;
	}

	.more {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding: 7px 10px;
		font-size: var(--fs-body);
		white-space: nowrap;
	}

	.more:empty {
		padding: 0;
	}

	@container (max-width: 600px) {
		.cards,
		.cards.extra {
			grid-template-columns: 4.25rem minmax(0, 1fr);
		}

		.card {
			grid-template-rows: auto auto;
		}

		.head {
			grid-column: 1;
			grid-row: 1 / 3;
			justify-content: flex-start;
			padding: 8px 8px 8px 2px;
		}

		.card.ours .head {
			padding-left: 8px;
		}

		.score {
			display: none;
		}

		.alliance.red {
			grid-row: 1;
		}

		.alliance.blue {
			grid-row: 2;
		}

		.alliance + .alliance {
			box-shadow: inset 0 1px var(--bg);
		}

		.alliance {
			grid-column: 2;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
			grid-auto-flow: row;
			gap: 8px;
			padding: 5px 10px;
		}

		.own {
			display: block;
			grid-column: 3;
			grid-row: 1;
			min-width: 3ch;
			color: var(--text-2);
			text-align: right;
		}

		.own.won {
			font-weight: 700;
		}

		.red .own.won {
			color: var(--red);
		}

		.blue .own.won {
			color: var(--blue);
		}

		.own.predicted {
			color: var(--text-3);
		}

		.card:has(.more) .head {
			grid-row: 1;
		}

		.more {
			grid-column: 1;
			grid-row: 2;
			justify-content: flex-start;
			padding: 0 8px 8px 2px;
			font-size: var(--fs-sm);
		}

		.captioned .head {
			grid-row: 2 / 4;
		}

		.captioned .alliance.red {
			grid-row: 2;
		}

		.captioned .alliance.blue {
			grid-row: 3;
		}

		.captioned:has(.more) .head {
			grid-row: 2;
		}

		.captioned .more {
			grid-row: 3;
		}

		.caption {
			padding-left: 2px;
		}
	}

	@media (pointer: coarse) {
		.team {
			position: relative;
		}

		a.team::after {
			content: '';
			position: absolute;
			inset: -6px -4px;
		}

		.pick {
			margin: -8px -6px -2px;
			padding: 8px 6px 2px;
		}
	}
</style>
