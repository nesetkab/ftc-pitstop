<script lang="ts" generics="T extends string">
	import Icon, { type IconName } from './Icon.svelte';

	interface Option {
		value: T;
		label: string;
		href?: string;
		icon?: IconName;
	}

	interface Props {
		label: string;
		options: readonly Option[];
		value: T;
		onselect?: (value: T) => void;
	}

	let { label, options, value, onselect }: Props = $props();

	const links = $derived(options.every((option) => option.href !== undefined));
</script>

{#if links}
	<nav class="seg" aria-label={label}>
		{#each options as option (option.value)}
			<a
				href={option.href}
				aria-current={option.value === value ? 'page' : undefined}
				aria-label={option.icon ? option.label : undefined}
				title={option.icon ? option.label : undefined}
				data-sveltekit-noscroll
				>{#if option.icon}<Icon name={option.icon} />{:else}{option.label}{/if}</a
			>
		{/each}
	</nav>
{:else}
	<div class="seg" role="group" aria-label={label}>
		{#each options as option (option.value)}
			<button
				type="button"
				class:icon={option.icon}
				aria-pressed={option.value === value}
				aria-label={option.icon ? option.label : undefined}
				title={option.icon ? option.label : undefined}
				onclick={() => onselect?.(option.value)}
			>
				{#if option.icon}<Icon name={option.icon} />{:else}{option.label}{/if}
			</button>
		{/each}
	</div>
{/if}

<style>
	.seg {
		display: inline-flex;
		flex: none;
		max-width: 100%;
		border: 1px solid var(--line-2);
		border-radius: var(--radius-control);
		overflow: hidden;
	}

	button,
	a {
		display: inline-flex;
		align-items: center;
		min-height: calc(var(--control-h) - 2px);
		padding: 0 12px;
		border: 0;
		background: transparent;
		color: var(--text-2);
		font: var(--control-font);
		text-decoration: none;
		white-space: nowrap;
		transition:
			background-color 150ms ease-out,
			color 150ms ease-out;
	}

	button.icon {
		justify-content: center;
		min-width: calc(var(--control-h) - 2px);
		padding: 0;
	}

	button + button,
	a + a {
		border-left: 1px solid var(--line-2);
	}

	button:hover,
	a:hover {
		background: color-mix(in srgb, var(--surface) 60%, transparent);
		color: var(--text);
	}

	button[aria-pressed='true'],
	a[aria-current='page'] {
		background: var(--selected);
		color: var(--text);
	}

	button:focus-visible,
	a:focus-visible {
		outline-offset: -2px;
	}

	@media (max-width: 760px) {
		button,
		a {
			padding: 0 9px;
		}
	}

	@media (pointer: coarse) {
		button,
		a {
			justify-content: center;
			min-width: 40px;
			min-height: 40px;
		}
	}
</style>
