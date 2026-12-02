<script lang="ts">
	import { record } from '#lib/format/index.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import Table from '#lib/ui/Table.svelte';
	import type { PairRecord, Tally } from './compare.ts';

	interface Props {
		pairs: PairRecord[];
		played: boolean;
	}

	let { pairs, played }: Props = $props();

	const count = (tally: Tally) => tally.wins + tally.losses + tally.ties;

	function against(pair: PairRecord): string {
		const games = count(pair.against);
		if (games === 0) return 'Never on opposite alliances';
		const ties = pair.against.ties > 0 ? `, ${pair.against.ties} tied` : '';
		return `${pair.a} won ${pair.against.wins}, ${pair.b} won ${pair.against.losses}${ties}`;
	}

	function together(pair: PairRecord): string {
		const games = count(pair.together);
		if (games === 0) return 'Never on the same alliance';
		const { wins, losses, ties } = pair.together;
		return `${record(wins, losses, ties)} in ${games} ${games === 1 ? 'match' : 'matches'}`;
	}
</script>

{#if !played}
	<EmptyState title="These teams have not played in the same match this season." />
{:else}
	<Table>
		<caption class="visually-hidden">Results between each pair of teams</caption>
		<thead>
			<tr>
				<th class="l pin" scope="col">Teams</th>
				<th class="l" scope="col">Against each other</th>
				<th class="l" scope="col">As partners</th>
			</tr>
		</thead>
		<tbody>
			{#each pairs as pair (`${pair.a}-${pair.b}`)}
				<tr>
					<th class="l pair pin" scope="row">{pair.a} and {pair.b}</th>
					<td class="l wrap" class:dim={count(pair.against) === 0}>{against(pair)}</td>
					<td class="l wrap" class:dim={count(pair.together) === 0}>
						{together(pair)}
						{#if pair.best}
							<span class="best"
								>Best score {pair.best.score} in
								<a href="/events/{pair.best.code}/matches/{pair.best.key}">{pair.best.label}</a
								></span
							>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</Table>
{/if}

<style>
	.pin {
		position: sticky;
		left: 0;
		z-index: 1;
		background: var(--bg);
	}

	td.wrap {
		vertical-align: top;
	}

	.best {
		display: block;
		font-size: 12.5px;
		color: var(--text-3);
	}

	th.pair {
		vertical-align: top;
		padding: 9px 10px;
		border-bottom: 1px solid var(--line);
		font-size: 14px;
		font-weight: 600;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}

	@media (max-width: 600px) {
		th.pair {
			min-width: 76px;
			padding-inline: 6px;
			white-space: normal;
		}

		.pin {
			box-shadow: inset -1px 0 var(--line);
		}
	}
</style>
