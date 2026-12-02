<script lang="ts" module>
	import type { CalibrationBin } from './accuracy.ts';

	export type CalibrationSeries = { label: string; bins: CalibrationBin[] };
</script>

<script lang="ts">
	import { fixed, integer } from '#lib/format/index.ts';

	interface Props {
		series: CalibrationSeries[];
		label: string;
		xTitle?: string;
		yTitle?: string;
		table?: boolean;
		size?: number;
	}

	let {
		series,
		label,
		xTitle = 'Predicted chance of winning',
		yTitle = 'Share of matches won',
		table = true,
		size = 300
	}: Props = $props();

	const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];
	const percent = (value: number) => `${Math.round(value * 100)}%`;
	const at = (value: number) => Number((value * 100).toFixed(3));

	const biggest = $derived(
		Math.max(1, ...series.flatMap((entry) => entry.bins.map((bin) => bin.n)))
	);
	const lines = $derived(
		series.map((entry, index) => {
			const points = entry.bins
				.filter((bin) => bin.n > 0)
				.sort((a, b) => a.predicted - b.predicted)
				.map((bin) => ({
					cx: at(bin.predicted),
					cy: at(1 - bin.observed),
					r: Number((2.5 + 3.5 * Math.sqrt(bin.n / biggest)).toFixed(2))
				}));
			return {
				label: entry.label,
				style: series.length === 1 ? 1 : index,
				points,
				path: points
					.map((point, step) => `${step === 0 ? 'M' : 'L'}${point.cx},${point.cy}`)
					.join(' ')
			};
		})
	);
</script>

<div class="calibration">
	<div
		class="frame"
		style:max-width="{Math.round(size * 1.14) + 86}px"
		role="img"
		aria-label={label}
	>
		<div class="plot" aria-hidden="true">
			<svg viewBox="0 0 100 100" preserveAspectRatio="none">
				{#each ticks as tick (tick)}
					<line class="grid" x1="0" x2="100" y1={at(1 - tick)} y2={at(1 - tick)} />
					<line class="grid" x1={at(tick)} x2={at(tick)} y1="0" y2="100" />
				{/each}
				<line class="reference" x1="0" y1="100" x2="100" y2="0" />
				{#each lines as line (line.label)}
					<path class="line s{line.style}" d={line.path} />
				{/each}
			</svg>
			<svg>
				{#each lines as line (line.label)}
					{#each line.points as point, index (index)}
						<circle class="point s{line.style}" cx="{point.cx}%" cy="{point.cy}%" r={point.r} />
					{/each}
				{/each}
			</svg>
			{#each ticks as tick (tick)}
				<span class="tick y" style:top="{at(1 - tick)}%">{percent(tick)}</span>
				<span class="tick x" style:left="{at(tick)}%">{percent(tick)}</span>
			{/each}
			<span class="axis x">{xTitle}</span>
			<span class="axis y">{yTitle}</span>
		</div>
	</div>

	<ul class="legend">
		{#each lines as line (line.label)}
			<li><span class="swatch s{line.style}" aria-hidden="true"></span>{line.label}</li>
		{/each}
		<li><span class="swatch reference" aria-hidden="true"></span>Predicted equals actual</li>
	</ul>

	{#if table}
		<div class="visually-hidden">
			<table>
				<caption>{label}</caption>
				<thead>
					<tr>
						<th scope="col">Series</th>
						<th scope="col">Predicted</th>
						<th scope="col">Actual</th>
						<th scope="col">Matches</th>
					</tr>
				</thead>
				<tbody>
					{#each series as entry (entry.label)}
						{#each entry.bins as bin, index (index)}
							<tr>
								<td>{entry.label}</td>
								<td>{fixed(bin.predicted * 100, 1)}%</td>
								<td>{fixed(bin.observed * 100, 1)}%</td>
								<td>{integer(bin.n)}</td>
							</tr>
						{/each}
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>

<style>
	.calibration {
		display: grid;
		gap: 8px;
		min-width: 0;
	}

	.frame {
		width: 100%;
		padding: 12px 24px 44px 62px;
		box-sizing: border-box;
	}

	.plot {
		position: relative;
		aspect-ratio: 1;
	}

	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	line,
	path {
		vector-effect: non-scaling-stroke;
	}

	.grid {
		stroke: var(--line);
	}

	.reference {
		stroke: var(--text-3);
		stroke-dasharray: 4 4;
	}

	.line {
		fill: none;
		stroke-width: 2;
		stroke-linejoin: round;
	}

	.line.s0 {
		stroke: var(--text-3);
	}

	.line.s1 {
		stroke: var(--text);
	}

	.point.s0 {
		fill: var(--text-3);
		stroke: var(--text-3);
	}

	.point.s1 {
		fill: var(--bg);
		stroke: var(--text);
		stroke-width: 1.75;
	}

	.plot > span {
		position: absolute;
		font: 500 var(--fs-xs) / 1 var(--font);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		color: var(--text-3);
	}

	.tick.y {
		right: calc(100% + 8px);
		translate: 0 -50%;
	}

	.tick.x {
		top: calc(100% + 8px);
		translate: -50% 0;
	}

	.plot > .axis {
		color: var(--text-2);
	}

	.axis.x {
		top: calc(100% + 28px);
		left: 50%;
		translate: -50% 0;
	}

	.axis.y {
		top: 50%;
		left: -56px;
		translate: -50% -50%;
		rotate: -90deg;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		color: var(--text-2);
	}

	.legend li {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.swatch {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		box-sizing: border-box;
	}

	.swatch.s0 {
		background: var(--text-3);
		border: 1.5px solid var(--text-3);
	}

	.swatch.s1 {
		background: var(--bg);
		border: 1.75px solid var(--text);
	}

	.swatch.reference {
		width: 16px;
		height: 0;
		border: 0;
		border-top: 1.5px dashed var(--text-3);
		border-radius: 0;
	}
</style>
