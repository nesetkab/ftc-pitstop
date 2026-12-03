import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ScheduleView from './ScheduleView.svelte';
import { fakeAnalysis, fixtureBundle, unplay } from './test-fixtures.ts';

afterEach(() => {
	cleanup();
});

const bundle = fixtureBundle('USAZGIQ');

function props(extra: Record<string, unknown> = {}) {
	return {
		code: bundle.event.code,
		matches: bundle.matches,
		teams: bundle.teams,
		timezone: bundle.event.timezone,
		...extra
	};
}

function matchLabels() {
	return screen
		.getAllByRole('list', { name: 'Match schedule' })
		.flatMap((list) => within(list).queryAllByRole('listitem'))
		.map((item) => item.querySelector('.label')?.textContent?.trim());
}

function card(label: string) {
	return screen.getByRole('link', { name: label }).closest('li')!;
}

describe('ScheduleView', () => {
	it('lists every qualification and playoff match', () => {
		render(ScheduleView, { props: props() });
		expect(screen.getByRole('heading', { name: 'Qualification matches' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Playoff matches' })).toBeInTheDocument();
		const labels = matchLabels();
		expect(labels).toHaveLength(44);
		expect(labels.slice(0, 3)).toEqual(['Q1', 'Q2', 'Q3']);
		expect(labels.at(-1)).toBe('M10');
		const q1 = card('Q1');
		expect(q1).toHaveTextContent('10:30');
		expect(q1.querySelector('.n.won')).toHaveTextContent('89');
		expect(screen.queryByText('Predicted')).toBeNull();
	});

	it('highlights one team, filters on request and reports the change', async () => {
		const onteam = vi.fn();
		render(ScheduleView, { props: props({ onteam }) });
		await fireEvent.change(screen.getByLabelText('Team'), { target: { value: '14624' } });
		expect(onteam).toHaveBeenCalledWith(14624);
		expect(matchLabels()).toHaveLength(44);
		expect(screen.getByText('8 matches')).toBeInTheDocument();
		const marked = [...document.querySelectorAll('.team.me .num')];
		expect(marked.map((chip) => chip.textContent?.trim())).toEqual(Array(8).fill('14624'));
		expect(document.querySelectorAll('.card.ours')).toHaveLength(8);
		await fireEvent.click(screen.getByRole('switch', { name: 'Only their matches' }));
		expect(matchLabels()).toEqual(['Q5', 'Q14', 'Q17', 'Q26', 'Q31', 'M1', 'M3', 'M5']);
		await fireEvent.change(screen.getByLabelText('Team'), { target: { value: '' } });
		expect(onteam).toHaveBeenLastCalledWith(null);
		expect(matchLabels()).toHaveLength(44);
	});

	it('starts from a team passed in', () => {
		render(ScheduleView, { props: props({ team: 2844 }) });
		expect(matchLabels().every((label) => label)).toBe(true);
		expect(screen.getByLabelText('Team')).toHaveValue('2844');
		expect(screen.getByText('8 matches')).toBeInTheDocument();
	});

	it('shows predictions and expected times for unplayed matches', () => {
		const later = unplay(bundle, (match) => match.level === 'playoff' || match.number > 30);
		render(ScheduleView, {
			props: { ...props(), matches: later.matches, ...pick(fakeAnalysis(later)) }
		});
		const q31 = card('Q31');
		expect(q31.querySelector('.sub')?.textContent).toMatch(/^~\d{1,2}:\d{2}\s?PM$/);
		expect(q31.querySelector('.score.predicted .pair')?.textContent).toMatch(/^\d+–\d+$/);
		expect(q31.querySelector('.chance')?.textContent?.trim()).toMatch(/^(Red|Blue) \d+%$/);
		expect(card('Q30').querySelector('.chance')).toBeNull();
	});

	it('shows the time under the match label', () => {
		render(ScheduleView, { props: props() });
		expect(card('Q1').querySelector('.sub')?.textContent).toMatch(/^10:30\s?AM$/);
	});

	it('shows team names under team numbers', () => {
		render(ScheduleView, { props: props() });
		expect(card('Q1')).toHaveTextContent('SCA Iron Eagles');
	});

	it('marks followed teams', () => {
		render(ScheduleView, { props: props({ followed: new Set([14624]) }) });
		const marked = document.querySelectorAll('.team.me .num');
		expect(marked.length).toBe(8);
		expect([...marked].every((chip) => chip.textContent?.trim() === '14624')).toBe(true);
	});
});

function pick(analysis: ReturnType<typeof fakeAnalysis>) {
	return { forecasts: analysis.forecasts, timing: analysis.timing };
}
