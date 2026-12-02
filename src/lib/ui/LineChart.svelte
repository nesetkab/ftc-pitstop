<script lang="ts" module>
	export type LinePoint = { label: string; value: number };
	export type LineDivider = { after: number; label: string };
</script>

<script lang="ts">
	import { fixed, integer } from '#lib/format/number.ts';
	import { labelEvery, linearScale, niceTicks } from './chart.ts';
	import { reveal } from './motion.ts';

	interface Props {
		points: LinePoint[];
		label: string;
		height?: number;
		yMin?: number;
		yMax?: number;
		divider?: LineDivider;
		format?: (value: number) => string;
		xName?: string;
		yName?: string;
	}

	let {
		points,
		label,
		height = 200,
		yMin = 0,
		yMax,
		divider,
		format = (value: number) => fixed(value),
		xName = 'Match',
		yName = 'Value'
	}: Props = $props();

	const margin = { top: 24, right: 18, bottom: 28, left: 34 };
	const FALLBACK = 320;

	let measured = $state(0);
	let active = $state<number | null>(null);

	const plotWidth = $derived(
		Math.max(1, (measured > 0 ? measured : FALLBACK) - margin.left - margin.right)
	);
	const values = $derived(points.map((point) => point.value));
	const ticks = $derived(
		niceTicks(Math.min(yMin, ...values), Math.max(yMax ?? Number.NEGATIVE_INFINITY, ...values), 4)
	);
	const y = $derived(linearScale([ticks[0], ticks[ticks.length - 1]], [100, 0]));
	const x = $derived(
		linearScale([0, Math.max(1, points.length - 1)], points.length > 1 ? [0, 100] : [50, 50])
	);
	const coords = $derived(
		points.map((point, index) => ({ ...point, x: x(index), y: y(point.value) }))
	);
	const segments = $derived(coords.slice(1).map((point, index) => [coords[index], point]));
	const spacing = $derived(
		points.length > 1 ? plotWidth / (points.length - 1) : Number.POSITIVE_INFINITY
	);
	const every = $derived(labelEvery(points.length, spacing, 44));
	const dividerX = $derived(
		divider && divider.after >= 0 && divider.after < points.length - 1
			? (x(divider.after) + x(divider.after + 1)) / 2
			: null
	);
	const flip = $derived(dividerX !== null && (dividerX / 100) * plotWidth > plotWidth - 62);
	const hovered = $derived(active === null ? null : (coords[active] ?? null));

	function pct(value: number) {
		return `${Number(value.toFixed(3))}%`;
	}

	function alignTip(at: number) {
		const offset = (at / 100) * plotWidth;
		if (offset < 22) return 'start';
		if (offset > plotWidth - 38) return 'end';
		return 'center';
	}

	function tickLabel(value: number) {
		return Number.isInteger(value) ? integer(value) : fixed(value, 1);
	}

	function track(event: PointerEvent) {
		if (points.length === 0) return;
		const box = (event.currentTarget as Element).getBoundingClientRect();
		const share = box.width > 0 ? (event.clientX - box.left) / box.width : 0;
		const index = Math.round(share * (points.length - 1));
		active = Math.min(points.length - 1, Math.max(0, index));
	}
</script>

<div class="chart" style:height="{height}px" bind:clientWidth={measured} {@attach reveal}>
	<div
		class="plot"
		style:inset="{margin.top}px {margin.right}px {margin.bottom}px {margin.left}px"
		aria-hidden="true"
	>
		<svg
			class="base"
			aria-hidden="true"
			onpointermove={track}
			onpointerleave={() => (active = null)}
		>
			{#each ticks as tick (tick)}
				<line class="grid" x1="0" x2="100%" y1={pct(y(tick))} y2={pct(y(tick))} />
			{/each}
			{#if divider && dividerX !== null}
				<line class="divider" x1={pct(dividerX)} x2={pct(dividerX)} y1="0" y2="100%" />
			{/if}
			{#if hovered}
				<line class="cross" x1={pct(hovered.x)} x2={pct(hovered.x)} y1="0" y2="100%" />
			{/if}
		</svg>
		<svg class="trace">
			{#each segments as [from, to], index (index)}
				<line class="line" x1={pct(from.x)} y1={pct(from.y)} x2={pct(to.x)} y2={pct(to.y)} />
			{/each}
		</svg>
		<svg>
			{#each coords as point, index (index)}
				<circle
					class={['point', { active: index === active }]}
					cx={pct(point.x)}
					cy={pct(point.y)}
					r="3.5"
				/>
			{/each}
		</svg>

		{#each ticks as tick (tick)}
			<span class="tick" style:top={pct(y(tick))}>{tickLabel(tick)}</span>
		{/each}
		{#if divider && dividerX !== null}
			<span class={['divider-label', { flip }]} style:left={pct(dividerX)}>{divider.label}</span>
		{/if}
		{#each coords as point, index (index)}
			{#if (points.length - 1 - index) % every === 0}
				<span class="x-label" style:left={pct(point.x)}>{point.label}</span>
			{/if}
		{/each}

		{#if hovered}
			<div
				class={['tip', alignTip(hovered.x)]}
				style:left={pct(hovered.x)}
				style:top={pct(hovered.y)}
			>
				<b>{format(hovered.value)}</b>
				<span>{hovered.label}</span>
			</div>
		{/if}
	</div>

	<div class="visually-hidden">
		<table>
			<caption>{label}</caption>
			<thead>
				<tr>
					<th scope="col">{xName}</th>
					<th scope="col">{yName}</th>
				</tr>
			</thead>
			<tbody>
				{#each points as point, index (index)}
					<tr>
						<td>{point.label}</td>
						<td>{format(point.value)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.chart {
		position: relative;
		min-width: 0;
	}

	.plot {
		position: absolute;
		pointer-events: none;
	}

	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.base {
		pointer-events: auto;
		touch-action: pan-y;
	}

	.grid {
		stroke: var(--line);
	}

	.line {
		stroke: var(--text);
		stroke-width: 2;
		stroke-linecap: round;
	}

	.point {
		fill: var(--bg);
		stroke: var(--text);
		stroke-width: 1.5;
	}

	.point.active {
		fill: var(--text);
	}

	.chart:global([data-reveal]) .trace {
		clip-path: inset(-6px);
	}

	.chart:global([data-reveal='draw']) .trace {
		transition: clip-path 700ms cubic-bezier(0.33, 1, 0.68, 1);
	}

	.chart:global([data-reveal='draw']) .point {
		transition: opacity 300ms ease-out 400ms;
	}

	.chart:global([data-reveal='wait']) .trace {
		clip-path: inset(-6px calc(100% + 6px) -6px -6px);
	}

	.chart:global([data-reveal='wait']) .point {
		opacity: 0;
	}

	.plot > span {
		position: absolute;
		color: var(--text-3);
		font: 500 var(--fs-xs) / 1 var(--font);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.tick {
		right: calc(100% + 8px);
		translate: 0 -50%;
	}

	.x-label {
		top: calc(100% + 14px);
		translate: -50% -50%;
	}

	.divider-label {
		top: -13px;
		translate: 6px -50%;
	}

	.divider-label.flip {
		translate: calc(-100% - 6px) -50%;
	}

	.divider {
		stroke: var(--line-2);
		stroke-dasharray: 3 3;
	}

	.cross {
		stroke: var(--line-2);
	}

	.tip {
		position: absolute;
		display: grid;
		padding: 5px 8px;
		border: 1px solid var(--line-2);
		border-radius: var(--radius-control);
		background: var(--bg);
		font-size: 12px;
		line-height: 1.3;
		white-space: nowrap;
		transform: translate(-50%, calc(-100% - 10px));
	}

	.tip.start {
		transform: translate(-8px, calc(-100% - 10px));
	}

	.tip.end {
		transform: translate(calc(-100% + 8px), calc(-100% - 10px));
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
