<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { getEventView } from '#lib/components/event/context.ts';
	import { teamParam } from '#lib/components/event/matches.ts';
	import { resultsText, teamsAction } from '#lib/components/event/empty.ts';
	import ResultsView from '#lib/components/event/ResultsView.svelte';
	import { withBreakdowns } from '#lib/game/breakdowns.ts';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const view = getEventView();
	const bundle = $derived(withBreakdowns(data.bundle, data.breakdowns));
	const teams = $derived(teamsAction(data.bundle));
	const played = $derived(bundle.matches.some((match) => match.result !== null));
	const initialOrder = () => (data.bundle.phase === 'done' ? 'asc' : 'desc');
	let order = $state<'asc' | 'desc'>(initialOrder());

	const team = $derived(teamParam(page.url));

	function choose(next: number | null) {
		const url = new URL(page.url.href);
		if (next === null) url.searchParams.delete('team');
		else url.searchParams.set('team', String(next));
		goto(url, { replace: true, reset: false });
	}
</script>

{#if played}
	<ResultsView
		code={bundle.event.code}
		matches={bundle.matches}
		teams={bundle.teams}
		followed={view.followed}
		bind:order
		{team}
		onteam={choose}
	/>
{:else}
	<EmptyState title={resultsText(data.bundle)} action={teams} />
{/if}
