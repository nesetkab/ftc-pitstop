import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import sample from './accuracy-sample.json';
import AccuracyReport from './AccuracyReport.svelte';
import { isAccuracyReport, type AccuracyReport as Report } from './accuracy.ts';

afterEach(() => {
	cleanup();
});

function load(): Report {
	const value: unknown = sample;
	if (!isAccuracyReport(value)) throw new Error('The sample file is not a valid report');
	return value;
}

function show(report: Report = load(), props: { sample?: boolean } = {}) {
	return render(AccuracyReport, { props: { report, ...props } });
}

function section(name: string): HTMLElement {
	return screen.getByRole('heading', { name }).closest('section') as HTMLElement;
}

function cells(row: HTMLElement): string[] {
	return [...row.querySelectorAll('td, th')].map((cell) => cell.textContent?.trim() ?? '');
}

describe('accuracy page', () => {
	it('opens with how often the chosen model picked the winner on untuned matches', () => {
		show();
		expect(screen.getByLabelText('Summary')).toHaveTextContent(
			'PitStop picked the winner in 73% of 2026 matches. None of those matches were used to tune it. Scores were off by 14.3 points per alliance on average.'
		);
	});

	it('explains the method and how the data was split', () => {
		show();
		const method = section('Method');
		expect(within(method).getByText(/predicts each match from OPR/)).toBeInTheDocument();
		expect(within(method).getByText(/tuned on\s+2021 to 2023/, { exact: false })).toHaveTextContent(
			'The model was tuned on 2021 to 2023, chosen on 2024 and 2025, and never saw 2026 before this test.'
		);
	});

	it('names aOPR for the robot OPR model', () => {
		const report = load();
		show({ ...report, chosen: { id: 'robot-opr', label: 'OPR with robot credit' } });
		const method = section('Method');
		expect(within(method).getByText(/predicts each match from aOPR/)).toBeInTheDocument();
	});

	it('uses the model label when it is not the OPR model', () => {
		const report = load();
		show({ ...report, chosen: { id: 'epa', label: 'EPA, sequential updates' } });
		expect(
			screen.getByText(/PitStop predicts each match with EPA, sequential updates\./)
		).toBeInTheDocument();
	});

	it('has one row per model and one column per season, newest first', () => {
		show();
		const table = within(section('Results by season')).getByRole('table');
		const headers = within(table)
			.getAllByRole('columnheader')
			.map((header) => header.textContent?.trim());
		expect(headers).toEqual(['Who uses it', 'Model', '2026', '2025', '2024']);
		const rows = [...table.querySelectorAll('tbody tr')].map((row) => cells(row as HTMLElement));
		expect(rows.map((row) => row.slice(0, 2))).toEqual([
			['PitStop', 'OPR with priors'],
			['—', 'EPA'],
			['FTCScout', 'Event OPR']
		]);
		expect(rows[0].slice(2)).toEqual(['73.4%', '74.8%', '76.3%']);
	});

	it('switches every season between winner accuracy, Brier score and score error', async () => {
		show();
		const results = section('Results by season');
		const table = within(results).getByRole('table');
		const first = () => cells(table.querySelector('tbody tr') as HTMLElement);
		await fireEvent.click(within(results).getByRole('button', { name: 'Brier score' }));
		expect(within(results).getByRole('button', { name: 'Brier score' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(first().slice(1)).toEqual(['OPR with priors', '0.174', '0.168', '0.159']);
		await fireEvent.click(within(results).getByRole('button', { name: 'Score error' }));
		expect(first().slice(1)).toEqual(['EPA', '14.3', '21.6', '28.0']);
	});

	it('shows a dash when a model has no result for a season', () => {
		const report = load();
		const seasons = report.seasons.map((season) =>
			season.season === 2026
				? { ...season, models: { 'opr-map': season.models['opr-map'] } }
				: season
		);
		show({ ...report, seasons });
		const table = within(section('Results by season')).getByRole('table');
		const epa = [...table.querySelectorAll('tbody tr')].find((row) =>
			row.textContent?.includes('EPA')
		) as HTMLElement;
		expect(cells(epa).slice(2)).toEqual(['—', '74.5%', '76.1%']);
	});

	it('highlights the model the site uses', () => {
		show();
		const table = within(section('Results by season')).getByRole('table');
		const highlighted = table.querySelectorAll('tr.me');
		expect(highlighted).toHaveLength(1);
		expect(highlighted[0]).toHaveTextContent('OPR with priors');
	});

	it('defines the measures in plain words', () => {
		show();
		const terms = section('Results by season').querySelectorAll('dt');
		expect([...terms].map((term) => term.textContent)).toEqual([
			'Winner accuracy',
			'Brier score',
			'Score error'
		]);
	});

	it('draws the calibration chart to scale with a y = x reference line', () => {
		show();
		const chart = within(section('Win chance calibration')).getByRole('img', {
			name: 'Predicted chance that red wins against how often red won'
		});
		const reference = chart.querySelector('line.reference') as SVGLineElement;
		const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((name) =>
			Number(reference.getAttribute(name))
		);
		expect(x2 - x1).toBe(y1 - y2);
		expect(x2 - x1).toBe(100);

		const circles = [...chart.querySelectorAll('circle')];
		expect(circles).toHaveLength(20);
		const first = circles[0];
		expect(parseFloat(first.getAttribute('cx')!)).toBeCloseTo(x1 + 0.0549 * 100, 1);
		expect(parseFloat(first.getAttribute('cy')!)).toBeCloseTo(y1 - 0.053 * 100, 1);
		const last = circles[9];
		expect(parseFloat(last.getAttribute('cx')!)).toBeCloseTo(x1 + 0.9463 * 100, 1);
		expect(parseFloat(last.getAttribute('cy')!)).toBeCloseTo(y1 - 0.9533 * 100, 1);
	});

	it('labels both axes and lists the two groups of seasons', () => {
		show();
		const calibration = section('Win chance calibration');
		expect(
			within(calibration).getByText('Predicted chance that red wins', { selector: '.axis' })
		).toBeInTheDocument();
		expect(
			within(calibration).getByText('Share of matches red won', { selector: '.axis' })
		).toBeInTheDocument();
		const legend = [...calibration.querySelectorAll('.legend li')].map((item) =>
			item.textContent?.trim()
		);
		expect(legend).toEqual(['2024 and 2025', '2026', 'Predicted equals actual']);
	});

	it('gives the calibration numbers in a table', () => {
		show();
		const table = within(section('Win chance calibration')).getByRole('table');
		const rows = [...table.querySelectorAll('tbody tr')] as HTMLElement[];
		expect(rows).toHaveLength(10);
		expect(rows[0].querySelector('td .full')).toHaveTextContent('0% to 10%');
		expect(cells(rows[0]).slice(1)).toEqual(['5.5%', '5.3%', '6,722', '5.5%', '4.9%', '399']);
	});

	it('fits the calibration table on a phone without losing the predicted and won numbers', () => {
		show();
		const table = within(section('Win chance calibration')).getByRole('table');
		const first = table.querySelector('tbody tr') as HTMLElement;
		expect(first.querySelector('td span.short[aria-hidden="true"]')).toHaveTextContent('0–10%');
		expect(first.querySelector('td .visually-hidden')).toHaveTextContent('0% to 10%');
		const optional = [...first.querySelectorAll('td.opt')].map((cell) => cell.textContent?.trim());
		expect(optional).toEqual(['6,722', '399']);
		const headers = within(table).getAllByRole('columnheader', { name: 'Matches' });
		expect(headers.every((header) => header.classList.contains('opt'))).toBe(true);
		expect(within(table).getAllByRole('columnheader', { name: 'Predicted' })).toHaveLength(2);
		const spans = [...table.querySelectorAll('thead tr.short th.group')].map((th) =>
			th.getAttribute('colspan')
		);
		expect(spans).toEqual(['2', '2']);
	});

	it('shows ranking point calibration with the base rate Brier score', () => {
		show();
		const rp = section('Ranking point chances');
		const table = within(rp).getAllByRole('table')[0];
		const rows = within(table)
			.getAllByRole('row')
			.slice(1)
			.map((row) => cells(row));
		expect(rows.map((row) => row[0])).toEqual([
			'Swarm, leave and park 16+',
			'Pollinator 1, 4+ tips',
			'Pollinator 2, 7+ tips'
		]);
		expect(rows[0].slice(1)).toEqual(['62.8%', '0.192', '0.234', '0.564']);
		expect(rows[1].slice(1)).toEqual(['7.4%', '0.036', '0.068', '0.128']);
		expect(within(rp).getAllByRole('img')).toHaveLength(3);
	});

	it('shows the queue time estimate error by how far ahead the match is', () => {
		show();
		const table = within(section('Queue time estimates')).getByRole('table');
		const headers = within(table)
			.getAllByRole('columnheader')
			.map((header) => header.textContent);
		expect(headers).toEqual(['Matches ahead', 'Median error in minutes', '1', '2', '3', '5', '10']);
		const groups = within(table)
			.getAllByRole('rowheader')
			.map((header) => header.textContent?.replace(/\s+/g, ' ').trim());
		expect(groups).toEqual(['Qualification matches 312 events', 'Playoff matches 40 events']);
		const quals = table.querySelectorAll('tbody')[0];
		const rows = [...quals.querySelectorAll('tr')].slice(1).map((row) => cells(row));
		expect(rows[0]).toEqual(['Our estimate', '1.2', '1.9', '2.6', '4.1', '6.9']);
		expect(rows[1]).toEqual([
			'Printed schedule plus current delay',
			'1.4',
			'2.4',
			'3.4',
			'5.1',
			'8.2'
		]);
		expect(rows[2]).toEqual(['Printed schedule', '15.1', '15.4', '15.6', '15.6', '14.8']);
		expect(rows[3]).toEqual(['Estimates measured', '5,831', '5,519', '5,207', '4,583', '3,072']);
	});

	it('leaves out sections the report has no data for', () => {
		const { calibration, rp, schedule, ...rest } = load();
		void calibration;
		void rp;
		void schedule;
		show(rest);
		expect(
			screen.queryByRole('heading', { name: 'Win chance calibration' })
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole('heading', { name: 'Ranking point chances' })
		).not.toBeInTheDocument();
		expect(screen.queryByRole('heading', { name: 'Queue time estimates' })).not.toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Results by season' })).toBeInTheDocument();
	});

	it('marks sample numbers and says when the results were generated', () => {
		show(load(), { sample: true });
		expect(screen.getByText(/Sample numbers/)).toBeInTheDocument();
		expect(screen.getByText(/Results generated Thursday, November 19, 2026/)).toBeInTheDocument();
		cleanup();
		show();
		expect(screen.queryByText(/Sample numbers/)).not.toBeInTheDocument();
	});
});
