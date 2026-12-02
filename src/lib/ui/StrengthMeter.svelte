<script lang="ts">
	import { fixed } from '#lib/format/number.ts';

	interface Props {
		value: number | null | undefined;
		max: number;
		strong?: boolean;
	}

	let { value, max, strong = false }: Props = $props();

	const share = $derived(value == null || !(max > 0) ? 0 : Math.min(1, Math.max(0, value / max)));
</script>

{#if value == null}
	<span class="none">–</span>
{:else}
	<span class="track" aria-hidden="true">
		<span class="fill" style:width="{(share * 100).toFixed(1)}%"></span>
	</span><span class={['num', { strong }]}>{fixed(value)}</span>
{/if}

<style>
	.none {
		color: var(--text-3);
	}

	.track {
		position: relative;
		display: inline-block;
		width: 40px;
		margin-right: 10px;
		height: 4px;
		overflow: hidden;
		border-radius: 2px;
		background: var(--line-2);
		vertical-align: middle;
	}

	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 2px;
		background: var(--text-3);
	}

	.num {
		display: inline-block;
		min-width: 4.6ch;
		text-align: right;
	}

	.strong {
		font-weight: 600;
	}

	@media (max-width: 600px) {
		.track {
			width: 28px;
		}
	}
</style>
