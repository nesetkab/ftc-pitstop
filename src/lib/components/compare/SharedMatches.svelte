<script lang="ts">
	import { shortDate } from '#lib/format/index.ts';
	import MatchCards, { type MatchCard } from '#lib/ui/MatchCards.svelte';
	import type { Meeting } from './compare.ts';

	interface Props {
		meetings: Meeting[];
		numbers: number[];
	}

	let { meetings, numbers }: Props = $props();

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
</script>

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

<style>
	.meetings {
		display: grid;
		gap: 20px;
	}

	.event {
		display: grid;
		gap: 8px;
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

	.where a {
		text-decoration: none;
	}

	.where a:hover {
		text-decoration: underline;
	}

	.date {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--text-3);
	}
</style>
