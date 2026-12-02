<script lang="ts">
	import { FLOWER_NAMES, PART_LABELS, POINTS } from '#lib/game/biobuzz.ts';
	import type { MatchResult, RobotPair, ScoreBreakdown } from '#lib/types.ts';
	import Table from '#lib/ui/Table.svelte';
	import FlowerStacks from './FlowerStacks.svelte';

	interface Props {
		result: MatchResult;
	}

	let { result }: Props = $props();

	type Line = {
		label: string;
		kind: 'head' | 'item' | 'total';
		count?: (breakdown: ScoreBreakdown) => number | null;
		points: (breakdown: ScoreBreakdown, color: 'red' | 'blue') => number | null;
	};

	const robots = (pair: RobotPair) => Number(pair[0]) + Number(pair[1]);

	const lines: Line[] = [
		{ label: PART_LABELS.auto, kind: 'head', points: (b) => b.points.auto },
		{
			label: PART_LABELS.leave,
			kind: 'item',
			count: (b) => robots(b.auto.leave),
			points: (b) => b.points.autoLeave
		},
		{
			label: PART_LABELS.park,
			kind: 'item',
			count: (b) => robots(b.auto.park),
			points: (b) => b.points.autoPark
		},
		{
			label: PART_LABELS.hiveTips,
			kind: 'item',
			count: (b) => b.auto.tips,
			points: (b) => b.points.autoHive
		},
		{ label: PART_LABELS.teleop, kind: 'head', points: (b) => b.points.teleop },
		{
			label: PART_LABELS.hiveTips,
			kind: 'item',
			count: (b) => b.teleop.tips,
			points: (b) => b.teleop.tips * POINTS.tip
		},
		{
			label: PART_LABELS.hivePieces,
			kind: 'item',
			count: (b) => b.teleop.cellBalls,
			points: (b) => b.teleop.cellBalls * POINTS.cellBall
		},
		{ label: PART_LABELS.flower, kind: 'item', points: (b) => b.points.teleopFlower },
		{
			label: PART_LABELS.gardenPieces,
			kind: 'item',
			count: (b) => b.teleop.gardenBalls,
			points: (b) => b.points.teleopGarden
		},
		{
			label: PART_LABELS.park,
			kind: 'item',
			count: (b) => robots(b.teleop.park),
			points: (b) => b.points.teleopPark
		},
		{ label: 'Fouls committed', kind: 'head', points: () => null },
		{ label: 'Minor', kind: 'item', count: (b) => b.minorFouls, points: () => null },
		{ label: 'Major', kind: 'item', count: (b) => b.majorFouls, points: () => null },
		{
			label: "Points from the other alliance's fouls",
			kind: 'item',
			points: (_, color) => result[color].foulPoints
		},
		{ label: PART_LABELS.total, kind: 'total', points: (_, color) => result[color].total }
	];

	const sides = $derived(
		(['red', 'blue'] as const).flatMap((color) => {
			const breakdown = result[color].breakdown;
			return breakdown ? [{ color, breakdown }] : [];
		})
	);

	const flowers = $derived(
		result.red.breakdown?.teleop.flowers ?? result.blue.breakdown?.teleop.flowers
	);
	const built = $derived(flowers && FLOWER_NAMES.some((name) => flowers[name].length > 0));
</script>

{#if sides.length === 2}
	<Table>
		<caption class="visually-hidden">Score breakdown</caption>
		<thead>
			<tr>
				<td></td>
				<th colspan="2" scope="colgroup" class="group side red">Red</th>
				<th colspan="2" scope="colgroup" class="group sep side blue">Blue</th>
			</tr>
			<tr>
				<th class="l" scope="col"><span class="visually-hidden">Part</span></th>
				<th scope="col">Count</th>
				<th scope="col">Points</th>
				<th scope="col" class="sep">Count</th>
				<th scope="col">Points</th>
			</tr>
		</thead>
		<tbody>
			{#each lines as line, index (index)}
				<tr class={line.kind}>
					<th scope="row" class="l">{line.label}</th>
					{#each sides as { color, breakdown } (color)}
						{@const points = line.points(breakdown, color)}
						<td class:sep={color === 'blue'}>{line.count?.(breakdown) ?? ''}</td>
						<td class={{ won: line.kind === 'total' && result.winner === color, [color]: true }}>
							{points ?? ''}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</Table>
	{#if flowers && built}
		<div class="panel">
			<h3 class="sec-title">Flowers at the end of the match</h3>
			<FlowerStacks {flowers} />
		</div>
	{/if}
{:else}
	<p class="muted">The detailed score breakdown isn't available for this match.</p>
{/if}

<style>
	th[scope='row'] {
		padding: 9px 10px;
		border-bottom: 1px solid var(--line);
		font-size: 14px;
		font-weight: 400;
		color: var(--text);
		text-align: left;
		white-space: normal;
	}

	tr.item th[scope='row'] {
		padding-left: 22px;
		color: var(--text-2);
	}

	tr.head th[scope='row'],
	tr.head td,
	tr.total th[scope='row'],
	tr.total td {
		font-weight: 600;
	}

	th.side {
		font-size: 13.5px;
		font-weight: 600;
	}

	th.red,
	tr.total td.won.red {
		color: var(--red);
	}

	th.blue,
	tr.total td.won.blue {
		color: var(--blue);
	}

	tr.total td {
		font-size: 16px;
	}

	tr.total td:not(.won) {
		color: var(--text-2);
	}

	.panel {
		display: grid;
		margin-top: 18px;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-title);
		align-content: start;
	}
</style>
