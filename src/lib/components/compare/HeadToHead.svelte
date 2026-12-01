<script lang="ts">
	import { record, shortDate } from '#lib/format/index.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import MatchCards, { type MatchCard } from '#lib/ui/MatchCards.svelte';
	import Table from '#lib/ui/Table.svelte';
	import type { Meeting, PairRecord, Tally } from './compare.ts';

	interface Props {
		pairs: PairRecord[];
		meetings: Meeting[];
		numbers: number[];
	}

	let { pairs, meetings, numbers }: Props = $props();

	const events = $derived.by(() => {
		const groups: { code: string; event: string; start: string; cards: MatchCard[] }[] = [];
		for (const meeting of meetings) {
			const group = groups.find((entry) => entry.code === meeting.code);
			if (group) group.cards.push(cardOf(meeting));
			else groups.push({ ...meeting, cards: [cardOf(meeting)] });
		}
		return groups;
	});

	function cardOf(meeting: Meeting): MatchCard {
		const side = (teams: number[]) =>
			teams.map((team) => ({ team, href: `/teams/${team}`, me: numbers.includes(team) }));
		return {
			key: `${meeting.code}:${meeting.key}`,
			label: meeting.label,
			href: `/events/${meeting.code}/matches/${meeting.key}`,
			red: side(meeting.red),
			blue: side(meeting.blue),
			score: { red: meeting.redScore, blue: meeting.blueScore },
			winner: meeting.winner ?? 'tie'
		};
	}

	const count = (tally: Tally) => tally.wins + tally.losses + tally.ties;

	function against(pair: PairRecord): string {
		const games = count(pair.against);
		if (games === 0) return 'Never on opposite alliances';
		const ties = pair.against.ties > 0 ? `, ${pair.against.ties} tied` : '';
		return `${pair.a} won ${pair.against.wins}, ${pair.b} won ${pair.against.losses}${ties}`;
	}

	function together(pair: PairRecord): string {
		const games = count(pair.together);
		if (games === 0) return 'Never on the same alliance';
		const { wins, losses, ties } = pair.together;
		return `${record(wins, losses, ties)} in ${games} ${games === 1 ? 'match' : 'matches'}`;
	}
</script>

{#if meetings.length === 0}
	<EmptyState title="These teams have not played in the same match this season." />
{:else}
	<Table>
		<caption class="visually-hidden">Results between each pair of teams</caption>
		<thead>
			<tr>
				<th class="l pin" scope="col">Teams</th>
				<th class="l" scope="col">Against each other</th>
				<th class="l" scope="col">As partners</th>
			</tr>
		</thead>
		<tbody>
			{#each pairs as pair (`${pair.a}-${pair.b}`)}
				<tr>
					<th class="l pair pin" scope="row">{pair.a} and {pair.b}</th>
					<td class="l wrap" class:dim={count(pair.against) === 0}>{against(pair)}</td>
					<td class="l wrap" class:dim={count(pair.together) === 0}>
						{together(pair)}
						{#if pair.best}
							<span class="best"
								>best score {pair.best.score} in
								<a href="/events/{pair.best.code}/matches/{pair.best.key}">{pair.best.label}</a
								></span
							>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</Table>
	<div class="meetings">
		{#each events as group (group.code)}
			<section class="event">
				<h3 class="where">
					<a href="/events/{group.code}">{group.event}</a>
					<span class="date">{shortDate(group.start)}</span>
				</h3>
				<MatchCards items={group.cards} label="Matches at {group.event}" />
			</section>
		{/each}
	</div>
{/if}

<style>
	.pin {
		position: sticky;
		left: 0;
		z-index: 1;
		background: var(--bg);
	}

	td.wrap {
		vertical-align: top;
	}

	.best {
		display: block;
		font-size: 12.5px;
		color: var(--text-3);
	}

	th.pair {
		vertical-align: top;
		padding: 9px 10px;
		border-bottom: 1px solid var(--line);
		font-size: 14px;
		font-weight: 600;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}

	.meetings {
		display: grid;
		gap: 18px;
	}

	.event {
		display: grid;
		gap: 6px;
	}

	.where {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 10px;
		margin: 0;
		font-size: 14px;
		font-weight: 600;
	}

	.date {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--text-3);
	}

	@media (max-width: 600px) {
		th.pair {
			min-width: 76px;
			padding-inline: 6px;
			white-space: normal;
		}

		.pin {
			box-shadow: inset -1px 0 var(--line);
		}
	}
</style>
