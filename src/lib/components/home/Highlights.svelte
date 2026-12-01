<script lang="ts">
	import MatchCards, { type MatchCard } from '#lib/ui/MatchCards.svelte';
	import type { Highlight, HighlightNames, Highlights } from './highlights.ts';

	interface Props {
		highlights: Highlights & { names: HighlightNames };
	}

	let { highlights }: Props = $props();

	function card(item: Highlight): MatchCard {
		const side = (teams: number[]) =>
			teams.map((team) => ({
				team,
				name: highlights.names.teams[team] ?? null,
				href: `/teams/${team}`
			}));
		return {
			key: `${item.event}:${item.key}`,
			label: item.label,
			href: `/events/${item.event}/matches/${item.key}`,
			caption: {
				text: highlights.names.events[item.event] ?? item.event,
				href: `/events/${item.event}`
			},
			red: side(item.red),
			blue: side(item.blue),
			score: { red: item.redScore, blue: item.blueScore },
			winner: item.winner ?? 'tie'
		};
	}
</script>

{#if highlights.highest.length > 0}
	<section aria-labelledby="best-title">
		<div class="head">
			<h2 class="sec-title" id="best-title">
				Highest scores {highlights.range === 'today' ? 'today' : 'this week'}
			</h2>
			<a class="more" href="/records?range=7">More records</a>
		</div>
		<MatchCards
			items={highlights.highest.map(card)}
			label="Highest scores {highlights.range === 'today' ? 'today' : 'this week'}"
		/>
	</section>
{/if}

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 4px 16px;
	}

	.more {
		font-size: 14px;
		color: var(--text-2);
	}

	.more:hover {
		color: var(--text);
	}

	@media (pointer: coarse) {
		.more {
			display: inline-block;
			margin-block: -10px;
			padding-block: 10px;
		}
	}
</style>
