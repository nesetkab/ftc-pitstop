<script lang="ts">
	import { fixed, integer, shortDate } from '#lib/format/index.ts';
	import { linearScale, niceTicks } from '#lib/ui/chart.ts';
	import { reveal } from '#lib/ui/motion.ts';
	import type { CompareTeam } from './compare.ts';
	import type { TrendLine } from './trend.ts';

	interface Props {
		teams: CompareTeam[];
		lines: TrendLine[];
		height?: number;
	}

	let { teams, lines, height = 240 }: Props = $props();

	const margin = { top: 16, right: 48, bottom: 28, left: 34 };
	const FALLBACK = 320;
	const LABEL_GAP = 13;
	const TICK_GAP = 52;

	let measured = $state(0);
	let active = $state<{ line: number; point: number } | null>(null);

	const plotWidth = $derived(
		Math.max(1, (measured > 0 ? measured : FALLBACK) - margin.left - margin.right)
	);
	const plotHeight = $derived(Math.max(1, height - margin.top - margin.bottom));
	const series = $derived(
		lines
			.map((line, index) => ({
				...line,
				slot: teams.findIndex((team) => team.number === line.number),
				order: index
			}))
			.filter((line) => line.points.length > 0)
	);
	const times = $derived(series.flatMap((line) => line.points.map((p) => Date.parse(p.start))));
	const ticks = $derived(
		niceTicks(0, Math.max(...series.flatMap((line) => line.points.map((p) => p.opr))), 4)
	);
	const x = $derived(linearScale([Math.min(...times), Math.max(...times)], [0, 1]));
	const y = $derived(linearScale([ticks[0], ticks[ticks.length - 1]], [1, 0]));
	const drawn = $derived(
		series.map((line) => {
			const coords = line.points.map((point) => ({
				...point,
				x: x(Date.parse(point.start)),
				y: y(point.opr)
			}));
			return { ...line, coords, segments: coords.slice(1).map((to, at) => [coords[at], to]) };
		})
	);
	const ends = $derived.by(() => {
		const marks = drawn.flatMap((line) =>
			line.coords.flatMap((point, index) => {
				const next = line.coords[index + 1];
				const from = { x: point.x * plotWidth, y: point.y * plotHeight };
				if (!next) return [{ number: line.number, ...from }];
				const to = { x: next.x * plotWidth, y: next.y * plotHeight };
				return Array.from({ length: 8 }, (_, step) => ({
					number: line.number,
					x: from.x + ((to.x - from.x) * step) / 8,
					y: from.y + ((to.y - from.y) * step) / 8
				}));
			})
		);
		const placed: { number: number; share: number; x: number; y: number }[] = [];
		const clear = (number: number, x: number, y: number) =>
			marks.every(
				(mark) =>
					mark.number === number ||
					mark.x < x - 5 ||
					mark.x > x + 36 ||
					mark.y < y - 15 ||
					mark.y > y + 5
			) &&
			placed.every((label) => Math.abs(label.x - x) >= 40 || Math.abs(label.y - y) >= LABEL_GAP);
		const order = drawn
			.map((line) => ({ number: line.number, last: line.coords[line.coords.length - 1] }))
			.sort((a, b) => a.last.y - b.last.y);
		for (const { number, last } of order) {
			const x = last.x * plotWidth + 8;
			const base = last.y * plotHeight + 4;
			const offsets = [0, 1, -1, 2, -2, 3, -3].map((step) => base + step * LABEL_GAP);
			const y = offsets.find((at) => clear(number, x, at)) ?? base;
			placed.push({ number, share: last.x, x, y: Math.min(plotHeight + 4, Math.max(4, y)) });
		}
		return placed;
	});
	const dates = $derived.by(() => {
		const starts = [...new Set(series.flatMap((line) => line.points.map((p) => p.start)))].sort(
			(a, b) => b.localeCompare(a)
		);
		const kept: { start: string; x: number }[] = [];
		for (const start of starts) {
			const at = x(Date.parse(start));
			if (kept.every((tick) => Math.abs(tick.x - at) * plotWidth >= TICK_GAP))
				kept.push({ start, x: at });
		}
		return kept;
	});
	const hovered = $derived.by(() => {
		if (!active) return null;
		const line = drawn[active.line];
		const point = line?.coords[active.point];
		return point ? { line, point } : null;
	});

	function pct(share: number) {
		return `${Number((share * 100).toFixed(3))}%`;
	}

	function nameOf(number: number) {
		return teams.find((team) => team.number === number)?.name ?? '';
	}

	function tickLabel(value: number) {
		return Number.isInteger(value) ? integer(value) : fixed(value, 1);
	}

	function alignTip(at: number) {
		const offset = at * plotWidth;
		if (offset < 46) return 'start';
		if (offset > plotWidth - 32) return 'end';
		return 'center';
	}

	function track(event: PointerEvent) {
		const box = (event.currentTarget as Element).getBoundingClientRect();
		if (box.width === 0 || box.height === 0) return;
		const px = event.clientX - box.left;
		const py = event.clientY - box.top;
		let best = { line: -1, point: -1, distance: Number.POSITIVE_INFINITY };
		for (const [lineIndex, line] of drawn.entries()) {
			for (const [pointIndex, point] of line.coords.entries()) {
				const distance = Math.hypot(point.x * box.width - px, (point.y * box.height - py) * 0.6);
				if (distance < best.distance) best = { line: lineIndex, point: pointIndex, distance };
			}
		}
		active = best.line >= 0 ? { line: best.line, point: best.point } : null;
	}
</script>

<div class="season">
	<ul class="key">
		{#each series as line (line.number)}
			<li>
				<span class="swatch s{line.slot}" aria-hidden="true"></span>
				<b>{line.number}</b>
				<span class="name">{nameOf(line.number)}</span>
			</li>
		{/each}
	</ul>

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
				{#if hovered}
					<line
						class="cross"
						x1={pct(hovered.point.x)}
						x2={pct(hovered.point.x)}
						y1="0"
						y2="100%"
					/>
				{/if}
			</svg>
			<svg class="trace">
				{#each drawn as line (line.number)}
					<g class="s{line.slot}" class:dim={hovered !== null && hovered.line !== line}>
						{#each line.segments as [from, to], index (index)}
							<line class="line" x1={pct(from.x)} y1={pct(from.y)} x2={pct(to.x)} y2={pct(to.y)} />
						{/each}
					</g>
				{/each}
			</svg>
			<svg>
				{#each drawn as line, lineIndex (line.number)}
					<g class="s{line.slot}" class:dim={hovered !== null && hovered.line !== line}>
						{#each line.coords as point, pointIndex (point.code)}
							<circle
								class={[
									'point',
									{ active: active?.line === lineIndex && active.point === pointIndex }
								]}
								cx={pct(point.x)}
								cy={pct(point.y)}
								r="4"
							/>
						{/each}
					</g>
				{/each}
			</svg>

			{#each ticks as tick (tick)}
				<span class="tick" style:top={pct(y(tick))}>{tickLabel(tick)}</span>
			{/each}
			{#each dates as tick (tick.start)}
				<span class="date" style:left={pct(tick.x)}>{shortDate(tick.start)}</span>
			{/each}
			{#each ends as end (end.number)}
				<span class="tag" style:left={pct(end.share)} style:top="{end.y - 4}px">{end.number}</span>
			{/each}

			{#if hovered}
				<div
					class={['tip', alignTip(hovered.point.x)]}
					style:left={pct(hovered.point.x)}
					style:top={pct(hovered.point.y)}
				>
					<b>{fixed(hovered.point.opr)}</b>
					<span>{hovered.line.number} at {hovered.point.event}</span>
					<span>{shortDate(hovered.point.start)}</span>
				</div>
			{/if}
		</div>
	</div>

	<div class="visually-hidden">
		<table>
			<caption>Season aOPR after each event</caption>
			<thead>
				<tr>
					<th scope="col">Team</th>
					<th scope="col">Event</th>
					<th scope="col">Date</th>
					<th scope="col">aOPR</th>
				</tr>
			</thead>
			<tbody>
				{#each series as line (line.number)}
					{#each line.points as point (point.code)}
						<tr>
							<td>{line.number}</td>
							<td>{point.event}</td>
							<td>{shortDate(point.start)}</td>
							<td>{fixed(point.opr)}</td>
						</tr>
					{/each}
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.season {
		--s0: #0085a3;
		--s1: #e0661f;
		--s2: #6a4ce2;
		--s3: #c2407a;
		display: grid;
		gap: 10px;
		min-width: 0;
	}

	@media screen and (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .season {
			--s0: #29adc4;
			--s1: #e76624;
			--s2: #9887ef;
			--s3: #e24d8b;
		}
	}

	@media screen {
		:global(:root[data-theme='dark']) .season {
			--s0: #29adc4;
			--s1: #e76624;
			--s2: #9887ef;
			--s3: #e24d8b;
		}
	}

	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 18px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
	}

	.key li {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}

	.key b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.key .name {
		max-width: 160px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-2);
	}

	.swatch {
		width: 14px;
		height: 3px;
		border-radius: 2px;
		background: var(--series);
	}

	.s0 {
		--series: var(--s0);
	}

	.s1 {
		--series: var(--s1);
	}

	.s2 {
		--series: var(--s2);
	}

	.s3 {
		--series: var(--s3);
	}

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

	.cross {
		stroke: var(--line-2);
	}

	.line {
		stroke: var(--series);
		stroke-width: 2;
		stroke-linecap: round;
	}

	.point {
		fill: var(--bg);
		stroke: var(--series);
		stroke-width: 2;
	}

	.point.active {
		fill: var(--series);
	}

	g {
		transition: opacity 120ms ease-out;
	}

	g.dim {
		opacity: 0.35;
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

	.date {
		top: calc(100% + 14px);
		translate: -50% -50%;
	}

	.plot > .tag {
		color: var(--text-2);
		font-weight: 600;
		translate: 8px -50%;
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
