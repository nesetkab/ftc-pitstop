<script lang="ts">
	import { bottomNectar, FLOWER_NAMES, flowerOwner } from '#lib/game/biobuzz.ts';
	import type { FlowerElement, Flowers } from '#lib/types.ts';

	interface Props {
		flowers: Flowers;
	}

	let { flowers }: Props = $props();

	const NAMES: Record<keyof Flowers, string> = {
		red: 'Red alliance',
		blue: 'Blue alliance',
		scoring: 'Scoring',
		audience: 'Audience'
	};

	const ELEMENTS: Record<FlowerElement, string> = {
		red: 'red nectar',
		blue: 'blue nectar',
		pollen: 'pollen'
	};

	const KEY: { element: FlowerElement; label: string }[] = [
		{ element: 'red', label: 'Red nectar' },
		{ element: 'blue', label: 'Blue nectar' },
		{ element: 'pollen', label: 'Pollen' }
	];

	const height = $derived(Math.max(3, ...FLOWER_NAMES.map((name) => flowers[name].length)));

	function describe(stack: FlowerElement[]): string {
		if (stack.length === 0) return 'Empty';
		const parts = stack.map((element) => ELEMENTS[element]).join(', ');
		return `Bottom to top: ${parts}`;
	}

	function owner(stack: FlowerElement[]): string {
		const color = flowerOwner(stack);
		if (color === 'red') return 'Red';
		if (color === 'blue') return 'Blue';
		return stack.length > 0 ? 'Pollen only' : 'Empty';
	}
</script>

<div class="wrap">
	<ul class="flowers">
		{#each FLOWER_NAMES as name (name)}
			{@const stack = flowers[name]}
			{@const top = flowerOwner(stack)}
			{@const bottom = bottomNectar(stack)}
			<li>
				<div class="stack" role="img" aria-label="{NAMES[name]} flower. {describe(stack)}.">
					{#each { length: height } as _, index (index)}
						<span class={['ball', stack[index] ?? 'none']}></span>
					{/each}
				</div>
				<span class="name">{NAMES[name]}</span>
				<span class={['owner', top]}>
					{#if bottom && bottom !== top}
						{owner(stack)} on top, {bottom} at the bottom
					{:else}
						{owner(stack)}
					{/if}
				</span>
			</li>
		{/each}
	</ul>
	<ul class="key" aria-hidden="true">
		{#each KEY as item (item.element)}
			<li><span class={['ball', item.element]}></span>{item.label}</li>
		{/each}
	</ul>
</div>

<style>
	.wrap {
		display: grid;
		gap: 14px;
		container-type: inline-size;
	}

	.flowers {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 16px 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.flowers li {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 2px;
		min-width: 0;
		text-align: center;
	}

	.stack {
		display: flex;
		flex-direction: column-reverse;
		gap: 4px;
		margin-bottom: 6px;
		padding: 0 14px 6px;
		border-bottom: 2px solid var(--text-3);
	}

	.ball {
		display: block;
		width: 18px;
		height: 18px;
		border-radius: 50%;
	}

	.ball.red {
		background: var(--red);
	}

	.ball.blue {
		background: var(--blue);
	}

	.ball.pollen {
		box-shadow: inset 0 0 0 3px var(--text-2);
	}

	.ball.none {
		box-shadow: inset 0 0 0 1px var(--line-2);
	}

	.name {
		font-size: 13.5px;
		font-weight: 500;
		line-height: 1.3;
	}

	.owner {
		font-size: 13px;
		line-height: 1.3;
		color: var(--text-2);
	}

	.owner.red {
		color: var(--red);
	}

	.owner.blue {
		color: var(--blue);
	}

	.key {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px 18px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		color: var(--text-2);
	}

	.key li {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.key .ball {
		width: 12px;
		height: 12px;
	}

	.key .ball.pollen {
		box-shadow: inset 0 0 0 2.5px var(--text-2);
	}

	@container (max-width: 340px) {
		.flowers {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
