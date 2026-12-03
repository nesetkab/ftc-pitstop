<script lang="ts">
	interface Props {
		number: number;
		alliance?: 'red' | 'blue';
		me?: boolean;
		lost?: boolean;
		href?: string;
		onclick?: () => void;
	}

	let { number, alliance, me = false, lost = false, href, onclick }: Props = $props();
</script>

{#if onclick}
	<button type="button" class={['team-chip', alliance, { me, lost }]} {onclick}>{number}</button>
{:else}
	<svelte:element this={href ? 'a' : 'span'} class={['team-chip', alliance, { me, lost }]} {href}>
		{number}
	</svelte:element>
{/if}

<style>
	.team-chip {
		display: inline-block;
		min-width: calc(var(--team-digits) + 6px);
		padding: 1px 6px 1px 0;
		border-radius: var(--radius-chip);
		color: var(--text);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		text-align: left;
		text-decoration: none;
		text-underline-offset: 3px;
		white-space: nowrap;
	}

	.red {
		color: var(--red);
	}

	.blue {
		color: var(--blue);
	}

	.me {
		min-width: calc(var(--team-digits) + 10px);
		margin-left: -4px;
		padding-left: 4px;
		box-shadow: inset 0 0 0 1.5px var(--accent);
	}

	.me:not(.red, .blue) {
		color: var(--accent);
	}

	.lost {
		opacity: 0.6;
	}

	button.team-chip {
		border: 0;
		background: none;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	a.team-chip:hover,
	button.team-chip:hover {
		text-decoration: underline;
	}

	@media (pointer: coarse) {
		a.team-chip,
		button.team-chip {
			position: relative;
		}

		a.team-chip::after,
		button.team-chip::after {
			content: '';
			position: absolute;
			inset: -8px 0;
		}
	}
</style>
