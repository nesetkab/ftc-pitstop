export type MatchRef =
	{ level: 'qual'; number: number } | { level: 'playoff'; series: number; game?: number };

export type Bracket = 'upper' | 'lower' | 'final';

export type ParsedMatch = MatchRef & { bracket?: Bracket; round?: number };

export type BracketSize = 4 | 6 | 8;

type Slot = [bracket: Bracket, round: number, name: string];

const SIZES: readonly BracketSize[] = [4, 6, 8];

const SLOTS: Record<BracketSize, Slot[]> = {
	4: [
		['upper', 1, 'Upper bracket round 1'],
		['upper', 1, 'Upper bracket round 1'],
		['lower', 2, 'Lower bracket round 1'],
		['upper', 2, 'Upper final'],
		['lower', 3, 'Lower final'],
		['final', 4, 'Finals'],
		['final', 5, 'Finals']
	],
	6: [
		['upper', 1, 'Upper bracket round 1'],
		['upper', 1, 'Upper bracket round 1'],
		['upper', 2, 'Upper bracket round 2'],
		['upper', 2, 'Upper bracket round 2'],
		['lower', 3, 'Lower bracket round 1'],
		['lower', 3, 'Lower bracket round 1'],
		['upper', 4, 'Upper final'],
		['lower', 4, 'Lower bracket round 2'],
		['lower', 5, 'Lower final'],
		['final', 6, 'Finals'],
		['final', 7, 'Finals']
	],
	8: [
		['upper', 1, 'Upper bracket round 1'],
		['upper', 1, 'Upper bracket round 1'],
		['upper', 1, 'Upper bracket round 1'],
		['upper', 1, 'Upper bracket round 1'],
		['lower', 2, 'Lower bracket round 1'],
		['lower', 2, 'Lower bracket round 1'],
		['upper', 2, 'Upper bracket round 2'],
		['upper', 2, 'Upper bracket round 2'],
		['lower', 3, 'Lower bracket round 2'],
		['lower', 3, 'Lower bracket round 2'],
		['upper', 4, 'Upper final'],
		['lower', 4, 'Lower bracket round 3'],
		['lower', 5, 'Lower final'],
		['final', 6, 'Finals'],
		['final', 7, 'Finals']
	]
};

const QUAL = /^(?:qualification|q-?)\s*(\d+)$/i;
const BRACKET = /^(upper|lower|final)\s+bracket\s+round\s+(\d+)\s+match\s+(\d+)$/i;
const PLAYOFF = /^m-?\s*(\d+)$/i;
const KEY = /^([qpm])(\d+)(?:-(\d+))?$/i;

function gameSuffix(match: MatchRef, separator: string): string {
	return match.level === 'playoff' && match.game && match.game > 1
		? `${separator}${match.game}`
		: '';
}

export function matchLabel(match: MatchRef): string {
	if (match.level === 'qual') return `Q${match.number}`;
	return `M${match.series}${gameSuffix(match, '-')}`;
}

export function matchKey(match: MatchRef): string {
	if (match.level === 'qual') return `q${match.number}`;
	return `p${match.series}${gameSuffix(match, '-')}`;
}

export function parseMatchKey(key: string): MatchRef | null {
	const found = KEY.exec(key.trim());
	if (!found) return null;
	const [, kind, first, second] = found;
	if (kind.toLowerCase() === 'q') return second ? null : { level: 'qual', number: Number(first) };
	if (second) return { level: 'playoff', series: Number(first), game: Number(second) };
	return { level: 'playoff', series: Number(first) };
}

export function parseMatchDescription(description: string): ParsedMatch | null {
	const text = description.trim().replace(/\s+/g, ' ');
	const qual = QUAL.exec(text);
	if (qual) return { level: 'qual', number: Number(qual[1]) };
	const bracket = BRACKET.exec(text);
	if (bracket) {
		return {
			level: 'playoff',
			series: Number(bracket[3]),
			bracket: bracket[1].toLowerCase() as Bracket,
			round: Number(bracket[2])
		};
	}
	const playoff = PLAYOFF.exec(text);
	if (playoff) return { level: 'playoff', series: Number(playoff[1]) };
	return null;
}

export function shortMatchLabel(description: string): string {
	const parsed = parseMatchDescription(description);
	return parsed ? matchLabel(parsed) : description;
}

function slotOf(match: ParsedMatch, size: BracketSize): Slot | null {
	if (match.level !== 'playoff' || !match.bracket || !match.round) return null;
	const slot = SLOTS[size][match.series - 1];
	return slot && slot[0] === match.bracket && slot[1] === match.round ? slot : null;
}

export function bracketSizes(descriptions: string[]): BracketSize[] {
	const parsed = descriptions
		.map(parseMatchDescription)
		.filter((match): match is ParsedMatch => match !== null && match.bracket !== undefined);
	return SIZES.filter((size) => parsed.every((match) => slotOf(match, size) !== null));
}

function bracketName(
	match: ParsedMatch & { level: 'playoff' },
	sizes: readonly BracketSize[]
): string | null {
	const names = new Set(
		sizes.flatMap((size) => {
			const slot = slotOf(match, size);
			if (!slot) return [];
			const unique = SLOTS[size].filter((other) => other[2] === slot[2]).length === 1;
			return [unique ? slot[2] : `${slot[2]} match ${match.series}`];
		})
	);
	return names.size === 1 ? [...names][0] : null;
}

export function matchTitle(match: ParsedMatch, sizes: readonly BracketSize[] = SIZES): string {
	if (match.level === 'qual') return `Qualification ${match.number}`;
	const game = gameSuffix(match, ', game ');
	if (match.bracket === 'final') {
		const first = match.round === 5 || match.round === 7 ? 2 : 1;
		return `Finals match ${match.round ? first : match.series}${game}`;
	}
	const named = bracketName(match, sizes);
	if (named) return `${named}${game}`;
	if (match.bracket) {
		const side = match.bracket === 'upper' ? 'Upper' : 'Lower';
		return `${side} bracket match ${match.series}${game}`;
	}
	return `Playoff match ${match.series}${game}`;
}
