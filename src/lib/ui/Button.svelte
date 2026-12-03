<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import Icon, { type IconName } from './Icon.svelte';

	type Variant = 'primary' | 'secondary';
	type LinkProps = HTMLAnchorAttributes & { href: string };
	type ButtonProps = HTMLButtonAttributes & { href?: undefined };
	type Props = (LinkProps | ButtonProps) & {
		variant?: Variant;
		icon?: IconName;
		iconEnd?: IconName;
		children: Snippet;
	};

	let { variant = 'primary', icon, iconEnd, children, class: className, ...rest }: Props = $props();
</script>

{#snippet content()}
	{#if icon}<Icon name={icon} size={14} />{/if}
	{@render children()}
	{#if iconEnd}<Icon name={iconEnd} size={14} />{/if}
{/snippet}

{#if rest.href !== undefined}
	<a class={['btn', variant, className]} {...rest as HTMLAnchorAttributes}>{@render content()}</a>
{:else}
	<button class={['btn', variant, className]} type="button" {...rest as HTMLButtonAttributes}>
		{@render content()}
	</button>
{/if}

<style>
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: var(--control-h);
		padding: 8px 12px;
		border: 1px solid var(--accent);
		border-radius: var(--radius-control);
		background: var(--accent);
		color: var(--on-accent);
		font: var(--control-font);
		text-decoration: none;
		white-space: nowrap;
		transition:
			background-color 150ms ease-out,
			border-color 150ms ease-out;
	}

	.primary:hover {
		border-color: var(--accent-hover);
		background: var(--accent-hover);
	}

	.secondary {
		border-color: var(--line-2);
		background: transparent;
		color: var(--text);
	}

	.secondary:hover {
		border-color: var(--text-3);
		background: var(--surface);
	}

	.btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.primary:disabled:hover {
		border-color: var(--accent);
		background: var(--accent);
	}

	.secondary:disabled:hover {
		border-color: var(--line-2);
		background: transparent;
	}

	@media (pointer: coarse) {
		.btn {
			min-height: 40px;
		}
	}
</style>
