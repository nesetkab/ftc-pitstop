<script lang="ts">
	import type { Team } from '#lib/types.ts';
	import Toggle from '#lib/ui/Toggle.svelte';

	interface Props {
		teams: Team[];
		followed?: ReadonlySet<number>;
		team?: number | null;
		only?: boolean;
		count?: number;
		onteam?: (team: number | null) => void;
	}

	let {
		teams,
		followed = new Set(),
		team = $bindable(null),
		only = $bindable(false),
		count,
		onteam
	}: Props = $props();

	const id = $props.id();

	const options = $derived(
		[...teams].sort(
			(a, b) =>
				Number(followed.has(b.number)) - Number(followed.has(a.number)) || a.number - b.number
		)
	);

	function choose(event: Event & { currentTarget: HTMLSelectElement }) {
		const value = Number(event.currentTarget.value);
		team = value > 0 ? value : null;
		onteam?.(team);
	}
</script>

<div class="picker">
	<label for="{id}-team">Team</label>
	<select id="{id}-team" value={team === null ? '' : String(team)} onchange={choose}>
		<option value="">All teams</option>
		{#each options as entry (entry.number)}
			<option value={String(entry.number)}>{entry.number} {entry.name}</option>
		{/each}
	</select>
	{#if team !== null}
		<span class="only">
			<Toggle label="Only their matches" bind:checked={only} />
			{#if count !== undefined}
				<span class="muted">{count} {count === 1 ? 'match' : 'matches'}</span>
			{/if}
		</span>
	{/if}
</div>

<style>
	.picker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		font-size: 14px;
	}

	label {
		color: var(--text-2);
	}

	.only {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	select {
		min-width: 0;
		max-width: min(100%, 22rem);
	}

	@media (max-width: 600px) {
		.picker {
			flex: 1 1 100%;
		}

		select {
			flex: 1 1 0;
			max-width: none;
		}

		.only {
			flex: 1 1 100%;
		}
	}
</style>
