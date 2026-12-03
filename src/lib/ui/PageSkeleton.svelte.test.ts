import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import PageSkeleton from './PageSkeleton.svelte';

afterEach(() => {
	cleanup();
});

function skeleton(route: string, tab: boolean) {
	const { container } = render(PageSkeleton, { props: { route, tab } });
	return container.querySelector('.skel') as HTMLElement;
}

describe('PageSkeleton', () => {
	it('shows match cards while a schedule or results tab loads', () => {
		for (const tab of ['schedule', 'results']) {
			const skel = skeleton(`/(app)/events/[code]/${tab}`, true);
			expect(skel.querySelectorAll('.card')).toHaveLength(8);
			expect(skel.querySelector('.rows')).toBeNull();
		}
	});

	it('shows table rows while other event tabs load', () => {
		const skel = skeleton('/(app)/events/[code]/rankings', true);
		expect(skel.querySelector('.rows')).not.toBeNull();
		expect(skel.querySelector('.cards')).toBeNull();
	});

	it('keeps the event header full size only on the event home', () => {
		expect(skeleton('/(app)/events/[code]', false).querySelector('.header.compact')).toBeNull();
		cleanup();
		const tab = skeleton('/(app)/events/[code]/results', false);
		expect(tab.querySelector('.header.compact')).not.toBeNull();
		expect(tab.querySelector('.cards')).not.toBeNull();
	});
});
