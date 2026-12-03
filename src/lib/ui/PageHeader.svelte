<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		meta?: string;
		lede?: Snippet;
		status?: Snippet;
		actions?: Snippet;
		compact?: boolean;
	}

	let { title, meta, lede, status, actions, compact = false }: Props = $props();
</script>

<header class={['page-header', { compact }]}>
	<h1><Brand text={title} /></h1>
	{#if meta}
		<p class="meta"><Brand text={meta} /></p>
	{/if}
	{#if lede}
		<div class="lede">{@render lede()}</div>
	{/if}
	{#if status}
		<p class="status">{@render status()}</p>
	{/if}
	{#if actions}
		<div class="actions">{@render actions()}</div>
	{/if}
</header>

<style>
	.page-header {
		--title-h: calc(var(--fs-title) * 1.2);
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 6px 20px;
	}

	.page-header > * {
		grid-column: 1;
		min-width: 0;
	}

	h1 {
		font-size: var(--fs-title);
		line-height: 1.2;
		letter-spacing: -0.015em;
		text-wrap: pretty;
	}

	.meta {
		font-size: var(--fs-md);
		color: var(--text-2);
	}

	.lede {
		margin-block: 6px 2px;
	}

	.status {
		font-size: var(--fs-body);
		color: var(--text-2);
	}

	.status :global(b),
	.status :global(strong) {
		color: var(--text);
		font-weight: 500;
	}

	.page-header > .actions {
		grid-row: 1;
		grid-column: 2;
		align-self: start;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
		margin-top: calc((var(--title-h) - var(--control-h)) / 2);
	}

	@media (max-width: 760px) {
		.page-header {
			grid-template-columns: minmax(0, 1fr);
		}

		.page-header > .actions {
			grid-row: auto;
			grid-column: 1;
			justify-content: flex-start;
			margin-top: 6px;
		}
	}

	@media (max-width: 600px) {
		.compact > .meta,
		.compact > .lede {
			display: none;
		}

		.page-header > .actions:has(> :global(:nth-child(3))) {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
