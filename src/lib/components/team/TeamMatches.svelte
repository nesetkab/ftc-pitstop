<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import { matchHref } from '#lib/components/event/matches.ts';
	import { record } from '#lib/format/index.ts';
	import MatchCards, { type MatchCard } from '#lib/ui/MatchCards.svelte';
	import { shortRange } from '#lib/format/time.ts';
	import type { MatchOutcome, TeamMatchEvent, TeamMatchRow } from './matches.ts';

	interface Props {
		events: TeamMatchEvent[];
		team: number;
	}

	let { events, team }: Props = $props();

	const OUTCOME: Record<MatchOutcome, string> = { win: 'W', loss: 'L', tie: 'T' };

	const outcomes = $derived(
		new Map<string, MatchOutcome | null>(
			events.flatMap((entry) => entry.rows.map((row) => [`${entry.code}:${row.key}`, row.outcome]))
		)
	);

	function card(entry: TeamMatchEvent, row: TeamMatchRow): MatchCard {
		const other = row.alliance === 'red' ? 'blue' : 'red';
		const side = (numbers: number[]) =>
			numbers.map((number) => ({
				team: number,
				name: entry.names[number] ?? null,
				href: number === team ? undefined : `/teams/${number}`,
				me: number === team
			}));
		const { score, against } = row;
		const winner = row.outcome === 'win' ? row.alliance : row.outcome === 'loss' ? other : 'tie';
		return {
			key: `${entry.code}:${row.key}`,
			label: row.label,
			href: matchHref(entry.code, row),
			sub: row.surrogate ? 'Surrogate' : null,
			red: side(row.red),
			blue: side(row.blue),
			score:
				score !== null && against !== null
					? {
							red: row.alliance === 'red' ? score : against,
							blue: row.alliance === 'blue' ? score : against
						}
					: null,
			winner: row.outcome ? winner : null
		};
	}

	let opened = $state<string[]>([]);

	function toggle(code: string, event: Event) {
		const open = (event.currentTarget as HTMLDetailsElement).open;
		if (open && !opened.includes(code)) opened = [...opened, code];
	}

	function count(entry: TeamMatchEvent): string {
		const played = entry.rows.filter((row) => row.outcome !== null).length;
		return played === 1 ? '1 match' : `${played} matches`;
	}
</script>

<div class="events">
	{#each events as entry, index (entry.code)}
		<details open={index === 0} ontoggle={(event) => toggle(entry.code, event)}>
			<summary>
				<span class="name"><Brand text={entry.name} /></span>
				<span class="meta">
					{shortRange(entry.start, entry.end)}, {count(entry)},
					{record(entry.record.wins, entry.record.losses, entry.record.ties)}
				</span>
			</summary>
			{#if index === 0 || opened.includes(entry.code)}
				<MatchCards
					items={entry.rows.map((row) => card(entry, row))}
					label="Matches for {team} at {entry.name}"
				>
					{#snippet extra(item)}
						{@const outcome = outcomes.get(item.key)}
						{#if outcome}
							<span class={['outcome', outcome]}>{OUTCOME[outcome]}</span>
						{/if}
					{/snippet}
				</MatchCards>
			{/if}
		</details>
	{/each}
</div>

<style>
	.events {
		display: grid;
		gap: 4px;
	}

	details {
		border-bottom: 1px solid var(--line);
	}

	details[open] {
		padding-bottom: 12px;
	}

	summary {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 12px;
		align-items: baseline;
		padding: 10px 0;
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary::before {
		content: '';
		flex: none;
		align-self: center;
		width: 6px;
		height: 6px;
		margin: 0 2px 0 2px;
		border-right: 1.5px solid var(--text-3);
		border-bottom: 1.5px solid var(--text-3);
		transform: rotate(-45deg);
		transition: transform 0.15s;
	}

	details[open] > summary::before {
		transform: rotate(45deg);
	}

	summary:hover .name {
		text-decoration: underline;
	}

	.name {
		font-weight: 600;
	}

	.meta {
		font-size: 13px;
		color: var(--text-2);
		font-variant-numeric: tabular-nums;
	}

	.outcome {
		display: inline-block;
		width: 1.6em;
		border-radius: var(--radius-chip);
		font-weight: 600;
		text-align: center;
	}

	.outcome.win {
		background: var(--accent-wash);
		color: var(--accent);
	}

	.outcome.loss,
	.outcome.tie {
		color: var(--text-3);
	}
</style>
