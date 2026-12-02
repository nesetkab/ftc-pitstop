<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import Table from '#lib/ui/Table.svelte';
	import type { TeamAwardRow } from './team-view.ts';

	interface Props {
		rows: TeamAwardRow[];
	}

	let { rows }: Props = $props();

	const events = $derived.by(() => {
		const byCode = new Map<string, { code: string; event: string; names: string[] }>();
		for (const row of rows) {
			const entry = byCode.get(row.code) ?? { code: row.code, event: row.event, names: [] };
			entry.names.push(row.name);
			byCode.set(row.code, entry);
		}
		return [...byCode.values()];
	});
</script>

<Table class="awards">
	<thead>
		<tr>
			<th class="l" scope="col">Event</th>
			<th class="l" scope="col">Awards</th>
		</tr>
	</thead>
	<tbody>
		{#each events as entry (entry.code)}
			<tr>
				<td class="l wrap event"><a href="/events/{entry.code}"><Brand text={entry.event} /></a></td>
				<td class="l wrap">
					{#each entry.names as name, index (index)}
						<span class="name"><Brand text={name} /></span>
					{/each}
				</td>
			</tr>
		{/each}
	</tbody>
</Table>

<style>
	:global(.awards) {
		max-width: 760px;
	}

	.event {
		width: 45%;
		vertical-align: top;
	}

	.name {
		display: block;
	}

	.name + .name {
		margin-top: 4px;
	}
</style>
