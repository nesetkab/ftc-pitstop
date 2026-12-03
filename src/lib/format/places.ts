const US_STATES: Record<string, string> = {
	AL: 'Alabama',
	AK: 'Alaska',
	AZ: 'Arizona',
	AR: 'Arkansas',
	CA: 'California',
	CO: 'Colorado',
	CT: 'Connecticut',
	DE: 'Delaware',
	DC: 'District of Columbia',
	FL: 'Florida',
	GA: 'Georgia',
	HI: 'Hawaii',
	ID: 'Idaho',
	IL: 'Illinois',
	IN: 'Indiana',
	IA: 'Iowa',
	KS: 'Kansas',
	KY: 'Kentucky',
	LA: 'Louisiana',
	ME: 'Maine',
	MD: 'Maryland',
	MA: 'Massachusetts',
	MI: 'Michigan',
	MN: 'Minnesota',
	MS: 'Mississippi',
	MO: 'Missouri',
	MT: 'Montana',
	NE: 'Nebraska',
	NV: 'Nevada',
	NH: 'New Hampshire',
	NJ: 'New Jersey',
	NM: 'New Mexico',
	NY: 'New York',
	NC: 'North Carolina',
	ND: 'North Dakota',
	OH: 'Ohio',
	OK: 'Oklahoma',
	OR: 'Oregon',
	PA: 'Pennsylvania',
	RI: 'Rhode Island',
	SC: 'South Carolina',
	SD: 'South Dakota',
	TN: 'Tennessee',
	TX: 'Texas',
	UT: 'Utah',
	VT: 'Vermont',
	VA: 'Virginia',
	WA: 'Washington',
	WV: 'West Virginia',
	WI: 'Wisconsin',
	WY: 'Wyoming',
	PR: 'Puerto Rico',
	GU: 'Guam',
	VI: 'U.S. Virgin Islands',
	AS: 'American Samoa',
	MP: 'Northern Mariana Islands'
};

const CA_PROVINCES: Record<string, string> = {
	AB: 'Alberta',
	BC: 'British Columbia',
	MB: 'Manitoba',
	NB: 'New Brunswick',
	NL: 'Newfoundland and Labrador',
	NS: 'Nova Scotia',
	NT: 'Northwest Territories',
	NU: 'Nunavut',
	ON: 'Ontario',
	PE: 'Prince Edward Island',
	QC: 'Quebec',
	SK: 'Saskatchewan',
	YT: 'Yukon'
};

export interface Place {
	city: string | null;
	state: string | null;
	country: string | null;
}

const US = new Set(['USA', 'US', 'United States', 'United States of America']);

export function isUnitedStates(country: string | null | undefined): boolean {
	return country != null && US.has(country);
}

function regionNames(country: string | null): Record<string, string> | null {
	if (isUnitedStates(country)) return US_STATES;
	if (country === 'Canada') return CA_PROVINCES;
	return null;
}

export function stateName(state: string | null, country: string | null): string | null {
	const names = regionNames(country);
	if (!state || !names) return null;
	return names[state.toUpperCase()] ?? state;
}

export function areaName(state: string | null, country: string | null): string | null {
	return regionNames(country) ? stateName(state, country) : country;
}

const CHINA_CITIES: Record<string, string> = {
	上海: 'Shanghai',
	北京: 'Beijing',
	重庆: 'Chongqing',
	天津: 'Tianjin',
	深圳: 'Shenzhen',
	广州: 'Guangzhou',
	杭州: 'Hangzhou',
	南京: 'Nanjing',
	苏州: 'Suzhou',
	成都: 'Chengdu',
	武汉: 'Wuhan',
	西安: "Xi'an",
	青岛: 'Qingdao',
	宁波: 'Ningbo',
	济南: 'Jinan',
	太原: 'Taiyuan',
	shanghai: 'Shanghai',
	beijing: 'Beijing',
	chongqing: 'Chongqing',
	tianjin: 'Tianjin',
	shenzhen: 'Shenzhen',
	guangzhou: 'Guangzhou',
	hangzhou: 'Hangzhou',
	nanjing: 'Nanjing',
	suzhou: 'Suzhou',
	chengdu: 'Chengdu',
	wuhan: 'Wuhan',
	xian: "Xi'an",
	qingdao: 'Qingdao',
	ningbo: 'Ningbo',
	jinan: 'Jinan',
	taiyuan: 'Taiyuan'
};

const CHINA_DISTRICTS: Record<string, { city: string; names: string[] }> = {
	SH: {
		city: 'Shanghai',
		names: [
			'huangpu',
			'xuhui',
			'changning',
			'jingan',
			'putuo',
			'hongkou',
			'yangpu',
			'minhang',
			'baoshan',
			'jiading',
			'pudong',
			'pudongnew',
			'chuansha',
			'jinshan',
			'songjiang',
			'qingpu',
			'fengxian',
			'chongming',
			'黄浦',
			'徐汇',
			'长宁',
			'静安',
			'普陀',
			'虹口',
			'杨浦',
			'闵行',
			'宝山',
			'嘉定',
			'浦东',
			'浦东新',
			'川沙',
			'金山',
			'松江',
			'青浦',
			'奉贤',
			'崇明'
		]
	},
	BJ: {
		city: 'Beijing',
		names: [
			'dongcheng',
			'xicheng',
			'chaoyang',
			'fengtai',
			'shijingshan',
			'haidian',
			'mentougou',
			'fangshan',
			'tongzhou',
			'shunyi',
			'changping',
			'daxing',
			'huairou',
			'pinggu',
			'miyun',
			'yanqing',
			'东城',
			'西城',
			'朝阳',
			'丰台',
			'石景山',
			'海淀',
			'门头沟',
			'房山',
			'通州',
			'顺义',
			'昌平',
			'大兴',
			'怀柔',
			'平谷',
			'密云',
			'延庆'
		]
	}
};

const LOWER_WORDS = new Set(['de', 'del', 'do', 'da', 'dos', 'das']);

function capitalize(word: string): string {
	return word.charAt(0).toUpperCase() + word.slice(1);
}

function titleWord(word: string, first: boolean): string {
	if (!first && LOWER_WORDS.has(word)) return word;
	const [head, ...rest] = word.split(/(?<=^\p{L})['’]/u);
	if (rest.length > 0) return `${head.toUpperCase()}'${capitalize(rest.join("'"))}`;
	return capitalize(word);
}

function titleCase(text: string): string {
	return text
		.toLowerCase()
		.replace(/[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu, (word, at: number) =>
			titleWord(word, at === 0)
		);
}

function needsCase(text: string): boolean {
	const lower = text.toLowerCase();
	const upper = text.toUpperCase();
	if (lower === upper) return false;
	if (text === lower) return true;
	return text === upper && /[AEIOU]/.test(text) && /\p{L}{3,}/u.test(text);
}

function chinaCity(city: string, state: string | null): string | null {
	const key = city
		.toLowerCase()
		.replace(/(\s*(new\s+)?district|\s*city|区|市)$/u, '')
		.replace(/[\s'’-]/g, '');
	if (CHINA_CITIES[key]) return CHINA_CITIES[key];
	const districts = state ? CHINA_DISTRICTS[state.toUpperCase()] : undefined;
	return districts?.names.includes(key) ? districts.city : null;
}

const CITY_ALIASES: Record<string, string> = {
	CDMX: 'Mexico City',
	APO: 'APO',
	FPO: 'FPO',
	DPO: 'DPO'
};

export function cityName(place: Place): string | null {
	const city = place.city?.split(',')[0].trim();
	if (!city) return null;
	if (CITY_ALIASES[city.toUpperCase()]) return CITY_ALIASES[city.toUpperCase()];
	if (place.country === 'China') {
		const known = chinaCity(city, place.state);
		if (known) return known;
	}
	return needsCase(city) ? titleCase(city) : city;
}

function names(city: string | null, part: string | null): boolean {
	if (!city || !part) return false;
	return `, ${city.toLowerCase()}`.endsWith(`, ${part.toLowerCase()}`);
}

export function placeName(place: Place, style: 'full' | 'short' = 'full'): string {
	const full = areaName(place.state, place.country);
	const area = style === 'short' && regionNames(place.country) && full ? place.state : full;
	const city = cityName(place);
	const repeated = names(city, full) || names(city, area);
	return [city, repeated ? null : area].filter(Boolean).join(', ');
}

const REGIONS: Record<string, string> = {
	USARL: 'Adventist Robotics League',
	USCALA: 'California Los Angeles',
	USCALS: 'California LAUSD',
	USCANO: 'California NorCal',
	USCASD: 'California San Diego',
	USCHS: 'Chesapeake',
	USFCT: 'Four Corners',
	USMOKS: 'Missouri and Kansas',
	USNYEX: 'New York Excelsior',
	USNYLI: 'New York Long Island',
	USNYNY: 'New York City',
	USTXCE: 'Texas Central',
	USTXHO: 'Texas Houston',
	USTXNO: 'Texas North',
	USTXSO: 'Texas South',
	USTXWP: 'Texas West and Panhandle',
	ONADOD: 'Military and Diplomatic',
	CMPZ2: 'FIRST Championship',
	CN: 'China',
	NL: 'Benelux',
	HK: 'Hong Kong',
	MO: 'Macau',
	TR: 'Türkiye'
};

let countryNames: Intl.DisplayNames | null | undefined;

function countryName(code: string): string | null {
	if (countryNames === undefined) {
		try {
			countryNames = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
		} catch {
			countryNames = null;
		}
	}
	try {
		const name = countryNames?.of(code);
		return name && name !== 'Unknown Region' ? name : null;
	} catch {
		return null;
	}
}

export function knownRegion(code: string | null | undefined): string | null {
	const key = code?.trim().toUpperCase();
	if (!key) return null;
	if (REGIONS[key]) return REGIONS[key];
	if (/^US[A-Z]{2}$/.test(key)) return US_STATES[key.slice(2)] ?? null;
	if (/^CA[A-Z]{2}$/.test(key)) return CA_PROVINCES[key.slice(2)] ?? null;
	if (/^[A-Z]{2}$/.test(key)) return countryName(key);
	return null;
}

export function regionName(code: string): string;
export function regionName(code: string | null | undefined): string | null;
export function regionName(code: string | null | undefined): string | null {
	if (!code) return null;
	return knownRegion(code) ?? code;
}
