<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import EventSections from '#lib/components/event/EventSections.svelte';
	import { statusLabel } from '#lib/components/event/dates.ts';
	import { typeLabel } from '#lib/components/event/event-meta.ts';
	import {
		filterEvents,
		groupByWeek,
		PAGE_SIZE,
		unpackEvents,
		windowCovers,
		type DateFilter,
		type ListedEvent
	} from '#lib/components/event/event-list.ts';
	import { seasonEvents } from '#lib/components/event/season-events.ts';
	import StrengthMeter from '#lib/components/region/StrengthMeter.svelte';
	import { integer } from '#lib/format/number.ts';
	import { shortRange } from '#lib/format/time.ts';
	import Button from '#lib/ui/Button.svelte';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import FilterPanel from '#lib/ui/FilterPanel.svelte';
	import { SEASON_NAME, siteTitle } from '#lib/seo.ts';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import SkeletonRows from '#lib/ui/SkeletonRows.svelte';
	import Seo from '#lib/ui/Seo.svelte';
	import StaleNotice from '#lib/ui/StaleNotice.svelte';
	import Term from '#lib/ui/Term.svelte';
	import type { PageProps } from './$types';

	const WHEN: { value: DateFilter; label: string }[] = [
		{ value: 'week', label: 'This week' },
		{ value: 'upcoming', label: 'Upcoming' },
		{ value: 'past', label: 'Past' },
		{ value: 'all', label: 'All' }
	];
	const COUNTED: Record<DateFilter, [string, string]> = {
		week: ['event this week', 'events this week'],
		upcoming: ['upcoming event', 'upcoming events'],
		past: ['past event', 'past events'],
		all: ['event', 'events']
	};

	let { data }: PageProps = $props();

	const renderedAt = () => data.renderedAt;

	let now = $state(renderedAt());
	let query = $state('');
	let region = $state('');
	let type = $state('');
	let when = $state<DateFilter>('upcoming');
	let limit = $state(PAGE_SIZE);
	let season = $state.raw<ListedEvent[] | null>(null);
	let failed = $state(false);
	let ready = false;

	const events = $derived(season ?? unpackEvents(data.events));
	const filters = $derived({ query, region, type, when });
	const finished = $derived(new Set(data.finished));
	const strongest = $derived(Math.max(0, ...events.map((event) => event.strength ?? 0)));
	const shown = $derived(filterEvents(events, filters, now, finished));
	const groups = $derived(groupByWeek(shown.slice(0, limit), now));
	const partial = $derived(season === null ? data.window : null);
	const covered = $derived(
		partial === null || windowCovers(partial, filters, limit, shown.length, now)
	);
	const waiting = $derived(!covered && !failed);
	const firstPageOnly = $derived(
		partial !== null && when === 'upcoming' && !query.trim() && !region && !type && shown.length > 0
	);
	const regionLabel = $derived(
		region
			? (data.regions.flatMap((group) => group.options).find((option) => option.value === region)
					?.label ?? null)
			: null
	);
	const chosenType = $derived(data.types.find((option) => option === type));
	const summary = $derived(
		[
			regionLabel ?? '',
			chosenType ? typeLabel(chosenType) : '',
			when === 'upcoming' ? '' : (WHEN.find((option) => option.value === when)?.label ?? '')
		].filter(Boolean)
	);
	const count = $derived(
		firstPageOnly ? Math.max(shown.length, partial?.upcoming ?? 0) : shown.length
	);
	const elsewhere = $derived(
		shown.length === 0 && when !== 'all'
			? filterEvents(events, { ...filters, when: 'all' }, now, finished).length
			: 0
	);

	$effect(() => {
		if (covered || failed) return;
		seasonEvents.load().then(
			(list) => (season = list),
			() => (failed = true)
		);
	});

	$effect(() => {
		now = Date.now();
		const timer = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	$effect(() => {
		const params = page.url.searchParams;
		untrack(() => {
			query = params.get('q') ?? '';
			region = params.get('region') ?? '';
			type = params.get('type') ?? '';
			const chosen = params.get('when');
			when = WHEN.some((option) => option.value === chosen) ? (chosen as DateFilter) : 'upcoming';
			ready = true;
		});
	});

	$effect(() => {
		const next = { q: query.trim(), region, type, when: when === 'upcoming' ? '' : when };
		if (!ready) return;
		untrack(() => {
			const url = new URL(page.url.href);
			for (const [key, value] of Object.entries(next)) {
				if (value) url.searchParams.set(key, value);
				else url.searchParams.delete(key);
			}
			if (url.search !== page.url.search) goto(url, { shallow: true, replace: true });
		});
	});

	$effect(() => {
		void filters;
		limit = PAGE_SIZE;
	});

	function retry() {
		failed = false;
	}

	function reset() {
		query = '';
		region = '';
		type = '';
		when = 'all';
	}
</script>

<Seo
	title={siteTitle(`FTC events, ${SEASON_NAME} season`)}
	description="All {integer(
		data.total
	)} FTC events in the {SEASON_NAME} season: qualifiers, league meets, championships and more, with live rankings, schedules, results and awards."
	path="/events"
/>

<EventSections />

<PageHeader title="Events" status={data.stale ? staleLine : undefined} />

{#snippet staleLine()}
	The event list couldn't be refreshed. <StaleNotice
		updated={data.fetchedAt}
		prefix="Last updated"
	/>.
{/snippet}

<form class="filters" role="search" onsubmit={(event) => event.preventDefault()}>
	<FilterPanel {summary}>
		{#snippet search()}
			<label class="search">
				<span class="visually-hidden">Search events</span>
				<input
					type="search"
					placeholder="Search by name, code or city"
					autocomplete="off"
					spellcheck="false"
					bind:value={query}
				/>
			</label>
		{/snippet}
		<label>
			<span class="visually-hidden">Region</span>
			<select bind:value={region}>
				<option value="">All regions</option>
				{#each data.regions as group (group.label)}
					<optgroup label={group.label}>
						{#each group.options as option (option.value)}
							<option value={option.value}>{option.label}</option>
						{/each}
					</optgroup>
				{/each}
			</select>
		</label>
		<label>
			<span class="visually-hidden">Event type</span>
			<select bind:value={type}>
				<option value="">All types</option>
				{#each data.types as option (option)}
					<option value={option}>{typeLabel(option)}</option>
				{/each}
			</select>
		</label>
		<Segmented label="Dates" options={WHEN} value={when} onselect={(value) => (when = value)} />
	</FilterPanel>
</form>

{#if failed && !covered}
	<p class="notice" role="status">
		Some events couldn't load.
		<button type="button" class="link" onclick={retry}>Try again</button>
	</p>
{/if}

{#if waiting && !firstPageOnly}
	<SkeletonRows label="Loading all {integer(data.total)} events." rows={10} />
{:else if shown.length === 0}
	<EmptyState title="No events match.">
		{#if elsewhere > 0}
			{integer(elsewhere)}
			{elsewhere === 1 ? 'event matches' : 'events match'} on other dates.
			<button type="button" class="link" onclick={() => (when = 'all')}>Show all dates</button>
		{:else}
			<button type="button" class="link" onclick={reset}>Clear filters</button>
		{/if}
	</EmptyState>
{:else}
	<p class="count">
		<span>{integer(count)} {COUNTED[when][count === 1 ? 0 : 1]}</span>
		{#if regionLabel}
			<a href="/regions/{region}">{regionLabel} region page</a>
		{/if}
	</p>
	<div class="table-wrap">
		<table class="t events">
			<caption class="visually-hidden">Events</caption>
			<thead>
				<tr>
					<th class="l" scope="col">Event</th>
					<th class="l type" scope="col">Type</th>
					<th class="l place" scope="col">Location</th>
					<th class="l" scope="col">Dates</th>
					<th class="teams" scope="col">Teams</th>
					<th class="opt" scope="col"><Term label="Strength" /></th>
				</tr>
			</thead>
			{#each groups as group (group.start)}
				<tbody>
					<tr class="week">
						<th class="l" colspan="6" scope="rowgroup">
							{#if group.current}
								<span class="now">This week</span>
								<span class="muted">{group.label}</span>
							{:else}
								{group.label}
							{/if}
						</th>
					</tr>
					{#each group.events as event (event.code)}
						<tr>
							<td class="l name">
								<a href="/events/{event.code}"><Brand text={event.name} /></a>
								<span class="sub">{event.place ?? ''}</span>
							</td>
							<td class="l type muted"><Brand text={typeLabel(event.type)} /></td>
							<td class="l place muted">{event.place ?? ''}</td>
							<td class="l dates">
								{shortRange(event.start, event.end)}
								{#if event.status === 'live'}
									<span class="today">{statusLabel(event, event.status, now)}</span>
								{/if}
							</td>
							<td class="teams">
								{#if event.teams == null}<span class="faint">–</span>{:else}{event.teams}{/if}
							</td>
							<td class="opt"><StrengthMeter value={event.strength} max={strongest} /></td>
						</tr>
					{/each}
				</tbody>
			{/each}
		</table>
	</div>
	{#if waiting}
		<SkeletonRows label="Loading more events." rows={3} />
	{:else if count > limit}
		<div>
			<Button variant="secondary" onclick={() => (limit += PAGE_SIZE * 2)}>Show more events</Button>
		</div>
	{/if}
{/if}

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
	}

	.search {
		flex: 1 1 260px;
	}

	input,
	select {
		width: 100%;
		min-width: 0;
	}

	input {
		padding: 7px 10px;
		border: 1px solid var(--line-2);
		border-radius: var(--radius-control);
		background: var(--bg);
		font-size: 14px;
		line-height: 1.4;
	}

	select {
		max-width: 260px;
	}

	input::placeholder {
		color: var(--text-3);
	}

	.count {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: -12px;
		font-size: 14px;
		color: var(--text-2);
		font-variant-numeric: tabular-nums;
	}

	.notice {
		font-size: 14px;
		color: var(--text-2);
	}

	.table-wrap {
		overflow-x: auto;
	}

	.events td {
		padding-block: 8px;
	}

	.week th {
		padding-top: 20px;
		font-size: 13px;
		font-weight: 600;
		color: var(--text);
		text-align: left;
	}

	tbody:first-of-type .week th {
		padding-top: 12px;
	}

	.now {
		margin-right: 6px;
	}

	.name {
		white-space: normal;
		min-width: 220px;
	}

	.name a {
		font-weight: 500;
	}

	.sub {
		display: none;
		font-size: 13px;
		color: var(--text-2);
	}

	.today {
		margin-left: 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--text);
	}

	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--text);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-thickness: 1px;
	}

	@media (max-width: 900px) {
		.type,
		.teams {
			display: none;
		}
	}

	@media (max-width: 760px) {
		.place {
			display: none;
		}

		.sub,
		.today {
			display: block;
		}

		.today {
			margin-left: 0;
		}

		.name {
			min-width: 0;
		}

		select {
			max-width: none;
		}

		.filters label:not(.search) {
			flex: 1 1 140px;
		}
	}
	@media (pointer: coarse) {
		input {
			min-height: 40px;
		}
	}
	@media (pointer: coarse), (max-width: 600px) {
		input {
			font-size: 16px;
		}
	}
</style>
