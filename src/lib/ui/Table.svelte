<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		children: Snippet;
		sticky?: boolean;
		maxHeight?: string;
		dense?: boolean;
		class?: string;
	}

	let {
		children,
		sticky = false,
		maxHeight = '70vh',
		dense = false,
		class: className
	}: Props = $props();
</script>

<div
	class={['table-wrap', className, { sticky }]}
	style:max-height={sticky ? maxHeight : undefined}
>
	<table class={['t', { sticky, dense }]}>
		{@render children()}
	</table>
</div>

<style>
	.table-wrap {
		overflow-x: auto;
	}

	.table-wrap:not(.sticky) {
		margin-block: -4px;
		padding-block: 4px;
	}

	.table-wrap.sticky {
		overflow-y: auto;
	}
</style>
