<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	type Props = HTMLAttributes<HTMLParagraphElement> & {
		lead: string;
		rest?: string;
		size?: 'normal' | 'large';
	};

	let { lead, rest, size = 'normal', class: className, ...attrs }: Props = $props();
</script>

<p class={['lede', size, className]} {...attrs}>
	<mark>{lead}</mark>
	{#if rest}<span>{rest}</span>{/if}
</p>

<style>
	.lede {
		max-width: 44em;
		font-size: var(--fs-lg);
		line-height: 1.45;
		text-wrap: pretty;
	}

	.large {
		max-width: 28em;
		font-size: 24px;
		line-height: 1.3;
		letter-spacing: -0.01em;
	}

	mark {
		background: none;
		color: var(--text);
		font-weight: 500;
	}

	span {
		color: var(--text-2);
	}

	@media (max-width: 600px) {
		.lede {
			font-size: 16px;
		}

		.large {
			font-size: 20px;
		}
	}
</style>
