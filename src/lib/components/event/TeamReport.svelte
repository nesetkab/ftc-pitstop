<script lang="ts">
	import Brand from '#lib/ui/Brand.svelte';
	import type {
		ReportPart,
		RpKey,
		TeamReport,
		UpcomingMatch
	} from '#lib/components/event/report.ts';
	import { hasTeam, matchCard, matchHref, sideOf } from '#lib/components/event/matches.ts';
	import type { Match } from '#lib/types.ts';
	import { fixed, integer, MISSING, ordinal, pct, record, time } from '#lib/format/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import Lede from '#lib/ui/Lede.svelte';
	import Table from '#lib/ui/Table.svelte';
	import MatchCards, { type MatchCard } from '#lib/ui/MatchCards.svelte';
	import Term from '#lib/ui/Term.svelte';
	import ScoreStrip from './ScoreStrip.svelte';

	interface Props {
		report: TeamReport;
		code: string;
		timeZone: string;
		followed?: ReadonlySet<number>;
		names?: ReadonlyMap<number, string>;
		matches?: Match[];
		compact?: boolean;
	}

	let {
		report,
		code,
		timeZone,
		followed = new Set(),
		names,
		matches = [],
		compact = false
	}: Props = $props();

	const OUTCOME = { win: 'W', loss: 'L', tie: 'T' } as const;

	const NESTED = new Set<ReportPart>(['hive', 'flower', 'garden', 'park']);
	const TERMS: Record<ReportPart, string> = {
		opr: 'aOPR',
		auto: 'Auto aOPR',
		teleop: 'Teleop aOPR',
		hive: 'Hive aOPR',
		flower: 'Flower aOPR',
		garden: 'Garden aOPR',
		park: 'Park aOPR',
		tips: 'Tips aOPR'
	};

	const RP_TERMS: Record<RpKey, string> = {
		swarm: 'Swarm',
		pollinator1: 'Poll. 1',
		pollinator2: 'Poll. 2'
	};

	const base = $derived(`/events/${code}`);
	const opr = $derived(report.parts?.find((row) => row.key === 'opr') ?? null);
	const expected = $derived(report.rated === 'expected');
	const valueLabel = $derived(expected ? 'Expected' : 'Here');
	const hasSeason = $derived(report.parts?.some((row) => row.season !== null) ?? false);
	const moreTakeaways = $derived(
		report.takeaways
			.slice(1)
			.map((line) => `${line}.`)
			.join(' ')
	);
	const upcoming = $derived(compact ? report.upcoming.slice(0, 4) : report.upcoming);

	function card(match: UpcomingMatch): MatchCard {
		const red = match.alliance === 'red';
		const side = (teams: number[]) =>
			teams.map((team) => ({
				team,
				name: names?.get(team) ?? null,
				href: `${base}/teams/${team}`,
				me: team === report.team || followed.has(team)
			}));
		const { score, opponentScore } = match;
		return {
			key: match.key,
			label: match.label,
			href: matchHref(code, match),
			sub: match.time === null ? null : time(match.time, timeZone),
			red: side(red ? [report.team, ...match.partners] : match.opponents),
			blue: side(red ? match.opponents : [report.team, ...match.partners]),
			score:
				score === null || opponentScore === null
					? null
					: {
							red: integer(red ? score : opponentScore),
							blue: integer(red ? opponentScore : score)
						},
			predicted: true
		};
	}

	type Fact = { label: string; value: string; note?: string };

	const facts = $derived.by(() => {
		const list: Fact[] = [];
		const { ranking } = report;
		if (ranking) {
			list.push({ label: 'Rank', value: String(ranking.rank), note: `of ${report.rankedOf}` });
			if (ranking.played > 0) {
				list.push({ label: 'Record', value: record(ranking.wins, ranking.losses, ranking.ties) });
				list.push({ label: 'RS', value: fixed(ranking.rs, 2) });
			}
		}
		if (opr) {
			list.push({
				label: expected ? 'Expected aOPR' : 'aOPR here',
				value: fixed(opr.value),
				note: `${ordinal(opr.rank)} of ${opr.of}`
			});
		}
		if (report.season) {
			list.push({
				label: 'Season aOPR',
				value: fixed(report.season.opr),
				note: `${ordinal(report.season.rank)} of ${integer(report.season.of)}`
			});
		}
		return list;
	});

	const marked = $derived(new Set([report.team, ...followed]));
	const results = $derived(
		compact
			? []
			: matches
					.filter((match) => match.result !== null && hasTeam(match, report.team))
					.map((match) => ({
						card: { ...matchCard(match, { code, names, followed: marked }), ours: false },
						outcome: outcomeOf(match)
					}))
	);
	const outcomes = $derived(new Map(results.map((entry) => [entry.card.key, entry.outcome])));

	function outcomeOf(match: Match): keyof typeof OUTCOME | null {
		const side = sideOf(match, report.team);
		if (!side || !match.result) return null;
		const winner = match.result.winner ?? null;
		if (winner === null) return 'tie';
		return winner === side ? 'win' : 'loss';
	}

	function digits(key: ReportPart): number {
		return key === 'tips' ? 2 : 1;
	}

	function share(earned: number, of: number): string {
		return of > 0 ? rate(earned / of) : MISSING;
	}

	function rate(value: number): string {
		return `${Math.round(value * 100)}%`;
	}
</script>

<article class={['report', { compact }]} aria-labelledby="report-{report.team}">
	<header class="head">
		<div class="title">
			<h2 id="report-{report.team}">
				<span class="num">{report.team}</span>
				{#if report.name}<span class="name"><Brand text={report.name} /></span>{/if}
			</h2>
			{#if facts.length > 0}
				<dl class="facts">
					{#each facts as fact (fact.label)}
						<div>
							<dt>{fact.label}</dt>
							<dd>
								{fact.value}
								{#if fact.note}<span class="faint">{fact.note}</span>{/if}
							</dd>
						</div>
					{/each}
				</dl>
			{/if}
		</div>
		{#if !compact}
			<div class="actions">
				<Button variant="secondary" href="/teams/{report.team}">Season page</Button>
				<Button variant="secondary" icon="print" onclick={() => window.print()}>Print</Button>
			</div>
		{/if}
	</header>

	{#if report.takeaways.length > 0 && !compact}
		<Lede lead="{report.takeaways[0]}." rest={moreTakeaways} aria-label="Takeaways" />
	{:else if report.takeaways.length > 0}
		<ul class="takeaways" aria-label="Takeaways">
			{#each report.takeaways as line (line)}
				<li>{line}</li>
			{/each}
		</ul>
	{/if}

	{#if report.league}
		<p class="note">Rankings, record and aOPR include earlier meets in the league.</p>
	{/if}

	<div class="grid">
		{#if report.parts}
			<section class="parts" aria-labelledby="parts-{report.team}">
				<h3 class="sec-title" id="parts-{report.team}">Scoring by part</h3>
				{#if compact}
					<Table>
						<thead>
							<tr>
								<th class="l" scope="col"><span class="visually-hidden">Measure</span></th>
								{#each report.parts as row (row.key)}
									<th scope="col"><Term label={row.label} term={TERMS[row.key]} /></th>
								{/each}
							</tr>
						</thead>
						<tbody>
							<tr>
								<th class="l row" scope="row">{valueLabel}</th>
								{#each report.parts as row (row.key)}
									<td class="strong">{fixed(row.value, digits(row.key))}</td>
								{/each}
							</tr>
							<tr>
								<th class="l row" scope="row">Rank</th>
								{#each report.parts as row (row.key)}
									<td>{ordinal(row.rank)}</td>
								{/each}
							</tr>
							<tr>
								<th class="l row" scope="row">Event avg</th>
								{#each report.parts as row (row.key)}
									<td class="muted">{fixed(row.average, digits(row.key))}</td>
								{/each}
							</tr>
							{#if hasSeason}
								<tr>
									<th class="l row" scope="row">Season</th>
									{#each report.parts as row (row.key)}
										<td class="muted">{fixed(row.season, digits(row.key))}</td>
									{/each}
								</tr>
							{/if}
						</tbody>
					</Table>
				{:else}
					<Table>
						<thead>
							<tr>
								<th class="l" scope="col">Part</th>
								<th scope="col">{valueLabel}</th>
								<th scope="col">Rank</th>
								<th scope="col">Event avg</th>
								{#if hasSeason}<th class="sep" scope="col">Season</th>{/if}
							</tr>
						</thead>
						<tbody>
							{#each report.parts as row (row.key)}
								<tr>
									<th class={['l', 'row', { nested: NESTED.has(row.key) }]} scope="row">
										<Term label={row.label} term={TERMS[row.key]} />
									</th>
									<td class="strong">{fixed(row.value, digits(row.key))}</td>
									<td>{ordinal(row.rank)} <span class="faint">of {row.of}</span></td>
									<td class="muted">{fixed(row.average, digits(row.key))}</td>
									{#if hasSeason}
										<td class="sep muted">{fixed(row.season, digits(row.key))}</td>
									{/if}
								</tr>
							{/each}
						</tbody>
					</Table>
				{/if}
			</section>
		{/if}

		<section class="consistency" aria-labelledby="spread-{report.team}">
			<h3 class="sec-title" id="spread-{report.team}">Match by match</h3>
			{#if report.spread}
				<dl class="stats">
					<div>
						<dt>Average</dt>
						<dd>{integer(report.spread.average)}</dd>
					</div>
					<div>
						<dt><Term label="Spread" /></dt>
						<dd>±{integer(report.spread.sd)}</dd>
					</div>
					<div>
						<dt>Best</dt>
						<dd>
							{integer(report.spread.best.score)}
							<span class="faint">{report.spread.best.label}</span>
						</dd>
					</div>
					<div>
						<dt>Worst</dt>
						<dd>
							{integer(report.spread.worst.score)}
							<span class="faint">{report.spread.worst.label}</span>
						</dd>
					</div>
					{#if report.trend && !compact}
						<div class="trend">
							<dt>First {report.trend.firstCount}</dt>
							<dd>{integer(report.trend.first)}</dd>
						</div>
						<div>
							<dt>Last {report.trend.secondCount}</dt>
							<dd>{integer(report.trend.second)}</dd>
						</div>
					{/if}
				</dl>
				<ScoreStrip
					{code}
					matches={report.played}
					scale={report.scale}
					average={report.eventAverage}
					{compact}
				/>
			{:else}
				<p class="muted">
					{report.eventStarted ? 'No matches played here.' : 'No matches played yet.'}
				</p>
			{/if}
		</section>

		{#if report.rp}
			<section class="habits" aria-labelledby="rp-{report.team}">
				<h3 class="sec-title" id="rp-{report.team}">Ranking points</h3>
				<table class="t rp">
					<thead>
						<tr>
							<th class="l" scope="col"><span class="visually-hidden">Ranking point</span></th>
							<th scope="col">Earned</th>
							<th scope="col">Rate</th>
							<th scope="col">Event avg</th>
						</tr>
					</thead>
					<tbody>
						{#each report.rp.habits as habit (habit.key)}
							<tr>
								<th class="l row" scope="row"
									><Term label={habit.label} term={RP_TERMS[habit.key]} /></th
								>
								<td>{habit.earned} <span class="faint">of {report.rp.played}</span></td>
								<td class="strong">{share(habit.earned, report.rp.played)}</td>
								<td class="muted">{rate(habit.event)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}

		{#if compact}
			<div class="notes" aria-hidden="true">
				<span>Notes</span>
				{#each [1, 2, 3, 4, 5] as line (line)}<i></i>{/each}
			</div>
		{/if}
	</div>

	{#if results.length > 0}
		<section class="played" aria-labelledby="played-{report.team}">
			<h3 class="sec-title" id="played-{report.team}">Matches</h3>
			<MatchCards
				items={results.map((entry) => entry.card)}
				label="Matches for {report.team} at this event"
			>
				{#snippet extra(item)}
					{@const outcome = outcomes.get(item.key)}
					{#if outcome}
						<span class={['outcome', outcome]}>{OUTCOME[outcome]}</span>
					{/if}
				{/snippet}
			</MatchCards>
		</section>
	{/if}

	{#if report.upcoming.length > 0}
		<section class="upcoming" aria-labelledby="next-{report.team}">
			<h3 class="sec-title" id="next-{report.team}">Remaining matches</h3>
			<MatchCards items={upcoming.map(card)} label="Remaining matches for {report.team}">
				{#snippet extra(item)}
					{@const chance = upcoming.find((match) => match.key === item.key)?.win ?? null}
					{#if chance !== null}
						<span class="chance">{pct(chance)} to win</span>
					{/if}
				{/snippet}
			</MatchCards>
		</section>
	{/if}
</article>

<style>
	.report {
		display: grid;
		gap: 20px;
		min-width: 0;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px 20px;
	}

	.title {
		display: grid;
		gap: 4px;
		min-width: 0;
	}

	h2 {
		font-size: 22px;
		line-height: 1.25;
	}

	.num {
		font-variant-numeric: tabular-nums;
	}

	.name {
		margin-left: 6px;
		font-weight: 500;
		color: var(--text-2);
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 28px;
		margin: 4px 0 0;
	}

	.facts div {
		display: grid;
		gap: 2px;
	}

	.facts dt {
		font-size: 12.5px;
		color: var(--text-3);
	}

	.facts dd {
		font-size: 16px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.facts .faint {
		font-size: 13px;
		font-weight: 400;
	}

	.outcome {
		display: inline-block;
		width: 1.6em;
		font-weight: 600;
		text-align: center;
	}

	.outcome.loss,
	.outcome.tie {
		font-weight: 500;
		color: var(--text-3);
	}

	.actions {
		display: flex;
		gap: 8px;
	}

	.takeaways {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0 0 0 14px;
		border-left: 2px solid var(--text);
		list-style: none;
		font-size: 16px;
		line-height: 1.4;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 36px 48px;
		align-items: start;
	}

	.report:not(.compact) .consistency {
		grid-column: 1 / -1;
		order: -1;
	}

	section {
		display: grid;
		gap: 10px;
		align-content: start;
		min-width: 0;
	}

	th.row {
		white-space: nowrap;
		padding: 9px 10px;
		border-bottom: 1px solid var(--line);
		font-size: 14px;
		font-weight: 400;
		color: var(--text);
	}

	th.nested {
		padding-left: 24px;
		color: var(--text-2);
	}

	td.strong {
		font-weight: 600;
	}

	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 28px;
	}

	.stats div {
		display: grid;
		gap: 2px;
	}

	.stats dt {
		font-size: 12.5px;
		color: var(--text-3);
	}

	.stats dd {
		font-size: 20px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.stats dd .faint {
		font-size: 13px;
		font-weight: 400;
	}

	.stats .trend {
		padding-left: 28px;
		border-left: 1px solid var(--line);
	}

	.chance {
		font-weight: 600;
	}

	.notes {
		display: none;
	}

	.compact {
		gap: 12px;
		font-size: 13px;
	}

	.compact h2 {
		font-size: 18px;
	}

	.compact .facts {
		gap: 4px 20px;
	}

	.compact .facts dd {
		font-size: 14px;
	}

	.compact .takeaways {
		font-size: 14px;
		gap: 2px;
	}

	.compact .grid {
		grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
		gap: 14px 28px;
	}

	.compact .parts {
		grid-column: 1 / -1;
	}

	.compact section {
		gap: 6px;
	}

	.compact .stats {
		gap: 6px 20px;
	}

	.compact .stats dd {
		font-size: 16px;
	}

	.compact .note {
		font-size: 12px;
	}

	.compact :global(table.t td),
	.compact th.row {
		padding: 5px 8px;
		font-size: 13px;
	}

	@media screen and (min-width: 761px) {
		.compact .grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media screen and (max-width: 860px) {
		.report:not(.compact) .grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (max-width: 600px) {
		.actions {
			width: 100%;
		}

		.report:not(.compact) .stats {
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 12px 16px;
		}

		.stats .trend {
			padding-left: 0;
			border-left: 0;
		}

		th.row {
			padding-inline: 6px;
		}

		th.nested {
			padding-left: 16px;
		}
	}

	@media print {
		.actions {
			display: none;
		}

		.report {
			gap: 10px;
			font-size: 11px;
		}

		.head h2 {
			font-size: 17px;
		}

		.facts dd {
			font-size: 12px;
		}

		.facts dt,
		.facts .faint {
			font-size: 9.5px;
		}

		.played {
			display: none;
		}

		.takeaways {
			gap: 1px;
			font-size: 12px;
		}

		.compact .takeaways {
			font-size: 11px;
		}

		.grid {
			grid-template-columns: 1fr 1fr;
			gap: 10px 24px;
		}

		.compact .grid {
			grid-template-columns: 1.1fr 1fr 0.9fr;
			gap: 8px 20px;
		}

		.report.compact :global(table.t td),
		.compact th.row.row {
			padding: 2px 6px;
		}

		.compact .parts {
			grid-column: 1 / -1;
			grid-row: auto;
		}

		section {
			gap: 4px;
			break-inside: avoid;
		}

		.sec-title {
			font-size: 12px;
		}

		.stats dd,
		.compact .stats dd {
			font-size: 14px;
		}

		.stats dt,
		.note {
			font-size: 9.5px;
		}

		.report :global(table.t th) {
			padding: 0 6px 3px;
			font-size: 9.5px;
		}

		.report :global(table.t td),
		th.row {
			padding: 3px 6px;
			font-size: 11px;
		}

		th.nested {
			padding-left: 14px;
		}

		.notes {
			display: block;
			font-size: 10px;
			color: var(--text-3);
		}

		.notes i {
			display: block;
			height: 6mm;
			border-bottom: 1px solid var(--line-2);
		}
	}
</style>
