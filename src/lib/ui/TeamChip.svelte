<script lang="ts">
	interface Props {
		number: number;
		alliance?: 'red' | 'blue';
		me?: boolean;
		lost?: boolean;
		href?: string;
	}

	let { number, alliance, me = false, lost = false, href }: Props = $props();
</script>

<svelte:element this={href ? 'a' : 'span'} class={['team-chip', alliance, { me, lost }]} {href}>
	{number}
</svelte:element>

<style>
	.team-chip {
		display: inline-block;
		min-width: calc(var(--team-digits) + 12px);
		padding: 2px 6px;
		border-radius: var(--radius-chip);
		background: var(--surface);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		text-align: center;
		text-decoration: none;
		white-space: nowrap;
	}

	.red {
		background: var(--red-wash);
		box-shadow: inset 0 -2px var(--red);
	}

	.blue {
		background: var(--blue-wash);
		box-shadow: inset 0 -2px var(--blue);
	}

	.me {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}

	.lost {
		opacity: 0.55;
	}

	a.team-chip:hover {
		text-decoration: underline;
	}

	@media (pointer: coarse) {
		a.team-chip {
			position: relative;
		}

		a.team-chip::after {
			content: '';
			position: absolute;
			inset: -8px 0;
		}
	}
</style>
