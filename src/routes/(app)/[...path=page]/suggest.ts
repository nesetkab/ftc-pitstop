export interface Suggestion {
	href: string;
	label: string;
}

const SECTIONS: Record<string, { path: string; label: string }> = {
	event: { path: '/events', label: 'Events' },
	events: { path: '/events', label: 'Events' },
	team: { path: '/teams', label: 'Teams' },
	teams: { path: '/teams', label: 'Teams' },
	region: { path: '/regions', label: 'Regions' },
	regions: { path: '/regions', label: 'Regions' },
	leaderboard: { path: '/leaderboards', label: 'Leaderboards' },
	leaderboards: { path: '/leaderboards', label: 'Leaderboards' },
	rankings: { path: '/leaderboards', label: 'Leaderboards' },
	record: { path: '/records', label: 'Records' },
	records: { path: '/records', label: 'Records' },
	workspace: { path: '/w', label: 'Team workspace' },
	advancement: { path: '/advancement', label: 'Advancement' },
	strength: { path: '/events/strength', label: 'Event strength' }
};

const TEAM = /^\d{1,6}$/;
const EVENT = /^[A-Za-z]{2,}[A-Za-z0-9]*\d[A-Za-z0-9]*$/;

export function suggestPage(pathname: string): Suggestion | null {
	const parts = pathname.split('/').filter(Boolean);
	if (parts.length === 0 || parts.length > 2) return null;
	const [first, second] = parts;
	const section = SECTIONS[first.toLowerCase()];
	if (second !== undefined) {
		if (!section) return null;
		if (section.path === '/teams' && TEAM.test(second)) {
			return { href: `/teams/${second}`, label: `Team ${second}` };
		}
		if (section.path === '/events' && EVENT.test(second)) {
			const code = second.toUpperCase();
			return { href: `/events/${code}`, label: `Event ${code}` };
		}
		if (section.path === '/regions') {
			const code = second.toUpperCase();
			return { href: `/regions/${code}`, label: `Region ${code}` };
		}
		return { href: section.path, label: section.label };
	}
	if (section) return { href: section.path, label: section.label };
	if (EVENT.test(first) && first.length <= 16) {
		const code = first.toUpperCase();
		return { href: `/events/${code}`, label: `Event ${code}` };
	}
	return null;
}
