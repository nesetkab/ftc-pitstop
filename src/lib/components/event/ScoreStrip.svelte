<script lang="ts">
	import type { PlayedMatch } from '#lib/components/event/report.ts';
	import { matchHref } from '#lib/components/event/matches.ts';
	import { integer } from '#lib/format/number.ts';

	interface Props {
		code: string;
		matches: PlayedMatch[];
		scale: number;
		average: number | null;
		compact?: boolean;
	}

	let { code, matches, scale, average, compact = false }: Props = $props();

	const words = { win: 'win', loss: 'loss', tie: 'tie' } as const;
	const share = (score: number) => Math.min(1, Math.max(0, score) / scale);
</script>

<div class={['strip', { compact }]}>
	<div class="scroll">
		<ol
			class="bars"
			aria-label="Alliance score by match"
			style:--count={Math.max(1, matches.length)}
		>
			{#each matches as match (match.key)}
				<li>
					<a
						href={matchHref(code, match)}
						class={[match.alliance, match.result]}
						aria-label="{match.label}, {integer(match.score)} to {integer(
							match.opponentScore
						)}, {words[match.result]}"
					>
						<span class="plot">
							<span class="bar" style:height="{share(match.score) * 100}%">
								<span class="value">{integer(match.score)}</span>
							</span>
						</span>
						<span class="label">{match.label}</span>
					</a>
				</li>
			{/each}
			{#if average !== null}
				<li class="avg" aria-hidden="true" style:--avg={share(average)}></li>
			{/if}
		</ol>
	</div>
	<ul class="key" aria-hidden="true">
		<li><i class="swatch win"></i>Win</li>
		<li><i class="swatch loss"></i>Loss</li>
		{#if average !== null}
			<li><i class="swatch line"></i>Event average</li>
		{/if}
	</ul>
</div>

<style>
	.strip {
		--plot: 160px;
		--label: 24px;
		--top: 20px;
		--col-min: 26px;
		--col-max: 72px;
		display: grid;
		gap: 10px;
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}

	.compact {
		--plot: 64px;
		--label: 18px;
		--top: 14px;
		--col-min: 18px;
		--col-max: 30px;
		gap: 4px;
	}

	.scroll {
		overflow-x: auto;
		padding-bottom: 2px;
	}

	.bars {
		position: relative;
		display: inline-grid;
		grid-template-columns: repeat(var(--count), minmax(var(--col-min), var(--col-max)));
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.compact .bars {
		gap: 4px;
	}

	.bars > li:not(.avg) {
		display: grid;
		min-width: 0;
	}

	a {
		display: grid;
		grid-template-rows: calc(var(--plot) + var(--top)) var(--label);
		color: inherit;
		text-decoration: none;
	}

	.plot {
		position: relative;
		display: flex;
		align-items: flex-end;
		padding-top: var(--top);
		border-bottom: 1px solid var(--line-2);
	}

	.bar {
		position: relative;
		display: block;
		width: 100%;
		min-height: 2px;
		border-radius: 2px 2px 0 0;
	}

	.red .bar {
		background: var(--red);
	}

	.blue .bar {
		background: var(--blue);
	}

	.red.loss .bar {
		background: var(--red-wash);
		border: 1.5px solid var(--red);
	}

	.blue.loss .bar {
		background: var(--blue-wash);
		border: 1.5px solid var(--blue);
	}

	.red.tie .bar {
		background: color-mix(in srgb, var(--red) 70%, transparent);
	}

	.blue.tie .bar {
		background: color-mix(in srgb, var(--blue) 70%, transparent);
	}

	.value {
		position: absolute;
		bottom: 100%;
		left: 50%;
		z-index: 1;
		padding: 0 2px 2px;
		translate: -50% 0;
		background: var(--bg);
		font-size: 12px;
		line-height: 1.2;
		color: var(--text-2);
		white-space: nowrap;
	}

	.label {
		align-self: end;
		overflow: hidden;
		font-size: 12px;
		line-height: 1.2;
		color: var(--text-3);
		text-align: center;
		white-space: nowrap;
	}

	.compact .value,
	.compact .label {
		font-size: 9.5px;
	}

	a:hover .bar,
	a:focus-visible .bar {
		outline: 2px solid var(--text);
		outline-offset: 1px;
	}

	a:hover .label,
	a:focus-visible .label {
		color: var(--text);
	}

	a:focus-visible {
		outline: none;
	}

	.avg {
		position: absolute;
		right: 0;
		bottom: calc(var(--label) + var(--avg) * var(--plot));
		left: 0;
		border-top: 1px dashed var(--text-3);
		pointer-events: none;
	}

	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		color: var(--text-2);
	}

	.compact .key {
		gap: 2px 12px;
		font-size: 11px;
	}

	.key li {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.swatch {
		display: block;
		width: 10px;
		height: 10px;
		border-radius: 2px;
		background: var(--text-2);
	}

	.swatch.loss {
		background: none;
		border: 1.5px solid var(--text-2);
	}

	.swatch.line {
		width: 14px;
		height: 0;
		border-top: 1px dashed var(--text-3);
		border-radius: 0;
		background: none;
	}

	@media print {
		.value {
			background: none;
		}

		.compact {
			--plot: 48px;
			--top: 12px;
			--label: 14px;
		}

		.compact .key {
			display: none;
		}
	}
</style>
