import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ProbCell from './ProbCell.svelte';

function row() {
	const table = document.createElement('table');
	const body = table.createTBody();
	const tr = body.insertRow();
	document.body.append(table);
	return tr;
}

function cell(p: number | null | undefined) {
	const target = row();
	render(ProbCell, { target, props: { p } });
	const td = target.querySelector('td');
	if (!td) throw new Error('ProbCell did not render a cell');
	return td;
}

afterEach(() => {
	cleanup();
	document.body.innerHTML = '';
});

describe('ProbCell', () => {
	it('shows whole percents with clamped tails', () => {
		expect(cell(0.586)).toHaveTextContent('59%');
		expect(cell(0.004)).toHaveTextContent('<1%');
		expect(cell(0.9971)).toHaveTextContent('>99%');
		expect(cell(0.5)).toHaveTextContent('50%');
	});

	it('shows a dash when there is no value', () => {
		expect(cell(null)).toHaveTextContent('—');
		expect(cell(undefined)).toHaveTextContent('—');
	});

	it('renders plain text with no fill', () => {
		const td = cell(0.76);
		expect(td).toHaveTextContent('76%');
		expect(td.getAttribute('style')).toBeNull();
	});
});
