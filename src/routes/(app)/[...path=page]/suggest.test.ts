import { describe, expect, it } from 'vitest';
import { suggestPage } from './suggest.ts';

describe('suggestPage', () => {
	it('fixes singular section names', () => {
		expect(suggestPage('/team/19666')).toEqual({ href: '/teams/19666', label: 'Team 19666' });
		expect(suggestPage('/event/uscaq1')).toEqual({
			href: '/events/USCAQ1',
			label: 'Event USCAQ1'
		});
		expect(suggestPage('/leaderboard')).toEqual({ href: '/leaderboards', label: 'Leaderboards' });
	});

	it('reads a bare event code as an event', () => {
		expect(suggestPage('/USMIBEQ')).toBeNull();
		expect(suggestPage('/USMIQ1')).toEqual({ href: '/events/USMIQ1', label: 'Event USMIQ1' });
	});

	it('falls back to the section for unknown subpages', () => {
		expect(suggestPage('/records/everything')).toEqual({ href: '/records', label: 'Records' });
	});

	it('offers nothing for paths it cannot read', () => {
		expect(suggestPage('/')).toBeNull();
		expect(suggestPage('/hello')).toBeNull();
		expect(suggestPage('/a/b/c')).toBeNull();
	});
});
