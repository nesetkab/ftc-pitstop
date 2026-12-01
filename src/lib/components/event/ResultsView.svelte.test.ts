import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ResultsView from './ResultsView.svelte';
import { fixtureBundle } from './test-fixtures.ts';

afterEach(() => cleanup());

const bundle = fixtureBundle('USAZGIQ');

function show() {
	render(ResultsView, {
		props: { code: 'USAZGIQ', matches: bundle.matches, teams: bundle.teams }
	});
}

describe('ResultsView', () => {
	it('shows each played match as a card with team names', () => {
		show();
		const quals = screen.getByRole('list', { name: 'Qualification matches' });
		expect(quals.querySelectorAll('li.card').length).toBeGreaterThan(0);
		expect(quals).toHaveTextContent('SCA Iron Eagles');
	});

	it('highlights the picked team and can filter to its matches', async () => {
		show();
		await fireEvent.change(screen.getByLabelText('Team'), { target: { value: '14624' } });
		expect(document.querySelectorAll('.card.ours')).toHaveLength(8);
		await fireEvent.click(screen.getByRole('switch', { name: 'Only their matches' }));
		expect(document.querySelectorAll('li.card')).toHaveLength(8);
	});

	it('switches to the points table', async () => {
		show();
		await fireEvent.click(screen.getByRole('button', { name: 'Points' }));
		expect(screen.getByRole('table', { name: 'Match results' })).toBeInTheDocument();
	});
});
