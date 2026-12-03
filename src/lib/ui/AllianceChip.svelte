<script lang="ts">
	interface Props {
		alliance: 'red' | 'blue';
		label?: string;
	}

	let { alliance, label }: Props = $props();
</script>

<span class={['chip', alliance]}>{label ?? (alliance === 'red' ? 'Red' : 'Blue')}</span>

<style>
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: var(--fs-sm);
		font-weight: 500;
		line-height: 1.45;
		white-space: nowrap;
	}

	.chip::before {
		content: '';
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: currentColor;
	}

	.red {
		color: var(--red);
	}

	.blue {
		color: var(--blue);
	}
</style>
