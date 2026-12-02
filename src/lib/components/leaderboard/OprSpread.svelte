<script lang="ts" module>
	export type SpreadMark = { team: number; opr: number };
</script>

<script lang="ts">
	import { fixed, integer } from '#lib/format/number.ts';
	import { niceTicks } from '#lib/ui/chart.ts';
	import type { Spread } from './spread.ts';

	interface Props {
		spread: Spread;
		marks?: SpreadMark[];
		height?: number;
	}

	let { spread, marks = [], height = 52 }: Props = $props();

	const MAX_MARKS = 4;
	const LABEL_ROW = 15;
	const LABEL_GAP = 9;
	const GAP = 0.14;

	let active = $state<number | null>(null);

	const end = $derived(spread.start + spread.step * spread.counts.length);
	const at = (value: number) => ((value - spread.start) / (end - spread.start)) * 100;
	const tallest = $derived(Math.max(1, ...spread.counts));
	const bars = $derived(
		spread.counts.map((count, index) => {
			const lo = spread.start + index * spread.step;
			const tall = count === 0 ? 0 : Math.max(2, (count / tallest) * 100);
			return { count, lo, hi: lo + spread.step, y: 100 - tall, height: tall };
		})
	);
	const placed = $derived.by(() => {
		const rows: number[] = [];
		return [...marks]
			.filter((mark) => Number.isFinite(mark.opr))
			.slice(0, MAX_MARKS)
			.sort((a, b) => a.opr - b.opr)
			.map((mark) => {
				const left = Math.min(100, Math.max(0, at(mark.opr)));
				let row = 0;
				while (rows[row] !== undefined && left - rows[row] < LABEL_GAP) row++;
				rows[row] = left;
				return { ...mark, left, row };
			});
	});
	const labelRows = $derived(Math.max(0, ...placed.map((mark) => mark.row + 1)));
	const ticks = $derived(
		niceTicks(spread.start, end, 5).filter((tick) => tick >= spread.start && tick <= end)
	);
	const hovered = $derived(active === null ? null : (bars[active] ?? null));
	const hoveredAt = $derived(active === null ? 0 : ((active + 0.5) / bars.length) * 100);

	function range(lo: number, hi: number) {
		return `${tickLabel(lo)} to ${tickLabel(hi)}`;
	}

	function tickLabel(value: number) {
		return Number.isInteger(value) ? integer(value) : fixed(value, 1);
	}

	function teams(count: number) {
		return count === 1 ? '1 team' : `${integer(count)} teams`;
	}

	function edge(left: number, margin: number) {
		if (left < margin) return 'start';
		if (left > 100 - margin) return 'end';
		return 'middle';
	}

	function track(event: PointerEvent) {
		const box = (event.currentTarget as Element).getBoundingClientRect();
		if (box.width === 0) return;
		const index = Math.floor(((event.clientX - box.left) / box.width) * bars.length);
		active = Math.min(bars.length - 1, Math.max(0, index));
	}
</script>

<div class="spread" style:--plot-h="{height}px" style:--labels-h="{labelRows * LABEL_ROW}px">
	<div
		class="plot"
		role="presentation"
		onpointermove={track}
		onpointerleave={() => (active = null)}
	>
		<svg
			viewBox="0 0 {bars.length} 100"
			preserveAspectRatio="none"
			width="100%"
			height="100%"
			aria-hidden="true"
		>
			{#each bars as bar, index (index)}
				<rect
					class={['bar', { active: index === active }]}
					x={index + GAP / 2}
					y={bar.y}
					width={1 - GAP}
					height={bar.height}
				/>
			{/each}
		</svg>
		{#each placed as mark (mark.team)}
			<span class="mark" style:left="{mark.left}%" aria-hidden="true">
				<span
					class={['mark-label', edge(mark.left, 4)]}
					style:top="{-(mark.row + 1) * LABEL_ROW - 2}px">{mark.team}</span
				>
			</span>
		{/each}
		{#if hovered}
			<div class={['tip', edge(hoveredAt, 14)]} style:left="{hoveredAt}%">
				<b>{teams(hovered.count)}</b>
				<span>aOPR {range(hovered.lo, hovered.hi)}</span>
			</div>
		{/if}
	</div>

	<div class="axis" aria-hidden="true">
		{#each ticks as tick (tick)}
			<span class={['tick', edge(at(tick), 3)]} style:left="{at(tick)}%">{tickLabel(tick)}</span>
		{/each}
	</div>

	<div class="visually-hidden">
		<table>
			<caption>Teams by aOPR</caption>
			<thead>
				<tr>
					<th scope="col">aOPR</th>
					<th scope="col">Teams</th>
				</tr>
			</thead>
			<tbody>
				{#each bars as bar, index (index)}
					{#if bar.count > 0}
						<tr>
							<td>{range(bar.lo, bar.hi)}</td>
							<td>{integer(bar.count)}</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
		{#each placed as mark (mark.team)}
			<p>Team {mark.team} has an aOPR of {fixed(mark.opr)}.</p>
		{/each}
	</div>
</div>

<style>
	.spread {
		position: relative;
		min-width: 0;
		padding-top: var(--labels-h);
	}

	.plot {
		position: relative;
		height: var(--plot-h);
		border-bottom: 1px solid var(--line-2);
		touch-action: pan-y;
	}

	svg {
		display: block;
	}

	.bar {
		fill: var(--line-2);
	}

	.bar.active {
		fill: var(--text-3);
	}

	.mark {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		margin-left: -1px;
		background: var(--accent);
		pointer-events: none;
	}

	.mark-label {
		position: absolute;
		left: 1px;
		translate: -50% 0;
		font-size: 11px;
		font-weight: 600;
		line-height: 15px;
		color: var(--accent);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.mark-label.start {
		translate: -1px 0;
	}

	.mark-label.end {
		translate: calc(-100% + 1px) 0;
	}

	.axis {
		position: relative;
		height: 18px;
	}

	.tick {
		position: absolute;
		top: 4px;
		translate: -50% 0;
		font-size: 11px;
		font-weight: 500;
		line-height: 1;
		color: var(--text-3);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.tick.start {
		translate: 0 0;
	}

	.tick.end {
		translate: -100% 0;
	}

	.tip {
		position: absolute;
		top: 0;
		z-index: 2;
		display: grid;
		padding: 5px 8px;
		border: 1px solid var(--line-2);
		border-radius: var(--radius-control);
		background: var(--bg);
		font-size: 12px;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
		translate: -50% calc(-100% - 6px);
	}

	.tip.start {
		translate: -8px calc(-100% - 6px);
	}

	.tip.end {
		translate: calc(-100% + 8px) calc(-100% - 6px);
	}

	.tip b {
		font-size: 14px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.tip span {
		color: var(--text-2);
	}
</style>
