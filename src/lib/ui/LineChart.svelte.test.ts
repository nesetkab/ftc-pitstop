import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import type { ComponentProps } from 'svelte';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import LineChart from './LineChart.svelte';

beforeAll(() => {
	globalThis.ResizeObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
	};
});

afterEach(() => {
	cleanup();
});

const points = [
	{ label: 'Start', value: 0 },
	{ label: 'Q1', value: 30 },
	{ label: 'M1', value: 60 }
];

function draw(props: Partial<ComponentProps<typeof LineChart>> = {}) {
	const { container } = render(LineChart, {
		props: { points, label: 'EPA after each match', ...props }
	});
	return container;
}

describe('LineChart', () => {
	it('places points as shares of the plot area', () => {
		const container = draw();
		const circles = [...container.querySelectorAll('circle')];
		expect(circles.map((circle) => circle.getAttribute('cx'))).toEqual(['0%', '50%', '100%']);
		expect(circles.map((circle) => circle.getAttribute('cy'))).toEqual(['100%', '50%', '0%']);
		const segments = [...container.querySelectorAll('line.line')].map((line) =>
			['x1', 'y1', 'x2', 'y2'].map((name) => line.getAttribute(name))
		);
		expect(segments).toEqual([
			['0%', '100%', '50%', '50%'],
			['50%', '50%', '100%', '0%']
		]);
	});

	it('draws a gridline and label for each clean tick', () => {
		const container = draw();
		const ticks = [...container.querySelectorAll('.tick')].map((text) => text.textContent);
		expect(ticks).toEqual(['0', '20', '40', '60']);
		const lines = [...container.querySelectorAll('line.grid')].map((line) =>
			line.getAttribute('y1')
		);
		expect(lines).toEqual(['100%', '66.667%', '33.333%', '0%']);
	});

	it('sizes the plot area in pixels so labels never scale', () => {
		const container = draw({ height: 170 });
		expect(container.querySelector<HTMLElement>('.chart')?.style.height).toBe('170px');
		expect(container.querySelector<HTMLElement>('.plot')?.style.inset).toBe('24px 18px 28px 34px');
	});

	it('extends the axis to yMax', () => {
		const container = draw({ yMax: 100 });
		const ticks = [...container.querySelectorAll('.tick')].map((text) => text.textContent);
		expect(ticks).toEqual(['0', '25', '50', '75', '100']);
		expect(container.querySelectorAll('circle')[2].getAttribute('cy')).toBe('40%');
	});

	it('draws the playoffs divider halfway between two points', () => {
		const container = draw({ divider: { after: 1, label: 'Playoffs' } });
		const divider = container.querySelector('line.divider');
		expect(divider?.getAttribute('x1')).toBe('75%');
		expect(container.querySelector('.divider-label')).toHaveTextContent('Playoffs');
	});

	it('labels every point and lists the values for screen readers', () => {
		const container = draw();
		const labels = [...container.querySelectorAll('.x-label')].map((text) => text.textContent);
		expect(labels).toEqual(['Start', 'Q1', 'M1']);
		const table = screen.getByRole('table', { name: 'EPA after each match' });
		const cells = [...table.querySelectorAll('td')].map((cell) => cell.textContent);
		expect(cells).toEqual(['Start', '0.0', 'Q1', '30.0', 'M1', '60.0']);
	});
});
