import { describe, expect, it } from 'vitest';
import { apexRedirect } from './canonical.ts';

describe('apexRedirect', () => {
	it('sends the bare domain to www with the path and query', () => {
		const response = apexRedirect(new URL('http://ftcpitstop.com/teams/724?view=rp'));
		expect(response?.status).toBe(308);
		expect(response?.headers.get('location')).toBe('https://www.ftcpitstop.com/teams/724?view=rp');
	});

	it('leaves www and other hosts alone', () => {
		expect(apexRedirect(new URL('https://www.ftcpitstop.com/'))).toBeNull();
		expect(apexRedirect(new URL('https://pitstop.thehive-site.workers.dev/'))).toBeNull();
	});
});
