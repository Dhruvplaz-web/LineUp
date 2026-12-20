import { BEARING_DIMENSIONS } from './bearingTable.js';

export type BearingSeal = '2RS' | 'ZZ' | 'open';
export type BearingClearance = 'C0' | 'C2' | 'C3' | 'C4' | 'C5';

export interface ParsedBearing {
  baseCode: string;
  canonicalCode: string;
  series: '60xx' | '62xx' | '63xx';
  boreMm: number;
  odMm: number;
  widthMm: number;
  seal: BearingSeal;
  clearance: BearingClearance;
  sealSpecified: boolean;
}

const BRAND_ALIASES = new Set([
  'skf', 'fag', 'nbc', 'nsk', 'ntn', 'timken', 'koyo', 'ina', 'local',
  'fenner', 'gates', 'pix', 'omron', 'festo', 'janatics',
  'crompton', 'kirloskar', 'abb', 'lovejoy', 'pf',
]);

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const INDIC_TERM_MAP: Array<[RegExp, string]> = [
  [/बेयरिंग|बेरिंग|बैरींग/g, ' bearing '],
  [/पट्टा|पट्टे|पटटा|बेल्ट/g, ' vbelt '],
  [/वाल्व|वॉल्व/g, ' valve '],
  [/सेंसर|सेन्सर/g, ' sensor '],
  [/मोटर/g, ' motor '],
  [/सील/g, ' seal '],
  [/\bpatta\b/g, ' vbelt '],
];

const TYPO_MAP: Record<string, string> = {
  berng: 'bearing',
  brng: 'bearing',
  brg: 'bearing',
  beering: 'bearing',
  bering: 'bearing',
  baring: 'bearing',
  bearng: 'bearing',
  vlv: 'valve',
  valv: 'valve',
  solnoid: 'solenoid',
  solinoid: 'solenoid',
  snsr: 'sensor',
  senser: 'sensor',
  prox: 'proximity',
  vbelt: 'vbelt',
  rubr: 'rubber',
  indl: 'industrial',
  sec: 'section',
  ph: 'phase',
};

/**
 * Lowercases text, fixes common industrial typos, strips punctuation, and optionally
 * removes brand aliases (kept during fuzzy text fallback so brand queries still match).
 */
export function cleanTokens(text: string, options: { stripBrands?: boolean } = {}): string[] {
  const { stripBrands = true } = options;
  let normalizedText = text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch).toLowerCase();
  for (const [pattern, replacement] of INDIC_TERM_MAP) {
    normalizedText = normalizedText.replace(pattern, replacement);
  }
  const lowered = normalizedText
    .replace(/p\+f/g, 'pf')
    .replace(/\b5\s*\/\s*2\b/g, '5by2')
    .replace(/\b3\s*\/\s*2\b/g, '3by2')
    .replace(/\bv[\s-]+belts?\b/g, 'vbelt')
    .replace(/\bno\s+seals?\b/g, 'open')
    .replace(/\bmetal\s+shields?\b/g, 'zz')
    .replace(/\bcontact\s+seals?\b/g, '2rs')
    .replace(/(\d+)\s*[x*]\s*(\d+)\s*[x*]\s*(\d+)/g, '$1x$2x$3')
    .replace(/(\d+)\s*"/g, '$1in')
    .replace(/[^a-z0-9\s]/g, ' ');

  return lowered
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => TYPO_MAP[tok] ?? tok)
    .filter((tok) => !stripBrands || !BRAND_ALIASES.has(tok));
}

function buildBearingCanonical(
  baseCode: string,
  seal: BearingSeal,
  clearance: BearingClearance,
  sealSpecified: boolean
): string {
  const clearancePart = clearance !== 'C0' ? `-${clearance}` : '';
  if (!sealSpecified) {
    return `${baseCode}${clearancePart}`;
  }
  const sealPart = seal === 'open' ? 'OPEN' : seal;
  return `${baseCode}-${sealPart}${clearancePart}`;
}

/**
 * Extracts ISO series, dimensions (from lookup table), seal suffix, and radial clearance
 * from a messy bearing query or canonical code.
 */
export function parseBearing(code: string): ParsedBearing | null {
  if (!code || !code.trim()) return null;

  const tokens = cleanTokens(code);
  // Explicit belt terminology must not be overridden by a bearing-shaped number.
  if (tokens.some((token) => ['vbelt', 'belt', 'section'].includes(token))) return null;
  const compact = tokens.join('');

  // Match 60xx, 62xx, or 63xx base code with optional attached seal/clearance suffixes
  // Includes SKF (2RS1/2RSH/2Z), FAG (2RSR/RSR/2ZR/ZR), NSK (DDU/DU/VV), NTN (LLU/LU/LLB), Timken (PP)
  const SEAL_2RS_RE = /^(2rsh|2rs1|2rsr|2rs|rs1|rsr|rs|ddu|du|vv|llu|lu|llb|pp)$/;
  const SEAL_ZZ_RE = /^(2zr|zr|2z|zz|z)$/;

  const match = compact.match(
    /(6[023]\d{2})(2rsh|2rs1|2rsr|2rs|rs1|rsr|rs|ddu|du|vv|llu|lu|llb|pp|2zr|zr|2z|zz|z|open)?(c[02345]|cn)?/
  );
  if (!match) return null;

  const baseCode = match[1];
  const dims = BEARING_DIMENSIONS[baseCode];
  if (!dims) return null;

  let seal: BearingSeal = 'open';
  let sealSpecified = false;
  const rawSuffix = match[2] ?? '';

  if (SEAL_2RS_RE.test(rawSuffix) || tokens.some((t) => SEAL_2RS_RE.test(t))) {
    seal = '2RS';
    sealSpecified = true;
  } else if (SEAL_ZZ_RE.test(rawSuffix) || tokens.some((t) => SEAL_ZZ_RE.test(t))) {
    seal = 'ZZ';
    sealSpecified = true;
  } else if (rawSuffix === 'open' || tokens.includes('open')) {
    seal = 'open';
    sealSpecified = true;
  }

  let clearance: BearingClearance = 'C0';
  const clearanceToken = match[3] ?? tokens.find((t) => /^c[02345n]$/.test(t));
  if (clearanceToken === 'c2') {
    clearance = 'C2';
  } else if (clearanceToken === 'c3') {
    clearance = 'C3';
  } else if (clearanceToken === 'c4') {
    clearance = 'C4';
  } else if (clearanceToken === 'c5') {
    clearance = 'C5';
  } else if (clearanceToken === 'c0' || clearanceToken === 'cn') {
    clearance = 'C0';
  }

  const canonicalCode = buildBearingCanonical(baseCode, seal, clearance, sealSpecified);

  return {
    baseCode,
    canonicalCode,
    series: dims.series,
    boreMm: dims.boreMm,
    odMm: dims.odMm,
    widthMm: dims.widthMm,
    seal,
    clearance,
    sealSpecified,
  };
}

/**
 * Normalizes messy user or inventory text into a canonical part code when recognized
 * (e.g. "SKF 6205 2RSH" -> "6205-2RS"), or a lowercase stripped string otherwise.
 */
export function normalize(text: string): string {
  if (!text || !text.trim()) return '';

  // 1. Bearings take priority (exact deterministic lookup)
  const bearing = parseBearing(text);
  if (bearing) {
    return bearing.canonicalCode;
  }

  const tokens = cleanTokens(text);
  const joined = tokens.join(' ');
  const compact = tokens.join('');

  // 2. V-Belts (e.g. "A 42", "A-42", "vbelt B52")
  const beltMatch = compact.match(/(?:vbelt|belt|section)?([ab])(\d{2})(?:in)?/);
  const hasBeltContext =
    tokens.includes('vbelt') ||
    tokens.includes('belt') ||
    tokens.includes('section') ||
    /^[ab]\d{2}$/.test(compact);
  if (beltMatch && hasBeltContext) {
    return `V-BELT-${beltMatch[1].toUpperCase()}${beltMatch[2]}`;
  }

  // 3. Sensors
  if (tokens.includes('e3f') || joined.includes('e3fds30c4') || (tokens.includes('photo') && tokens.includes('sensor')) || (tokens.includes('optical') && tokens.includes('sensor'))) {
    return 'PHOTO-E3F';
  }
  const proxMatch = joined.match(/\bm(12|18)\b/);
  if (proxMatch && (tokens.includes('proximity') || tokens.includes('inductive') || tokens.includes('sensor') || tokens.includes('pnp') || tokens.includes('npn'))) {
    const polarity = tokens.includes('pnp') ? 'PNP' : tokens.includes('npn') ? 'NPN' : '';
    return polarity ? `PROX-M${proxMatch[1]}-${polarity}` : `PROX-M${proxMatch[1]}`;
  }

  // 4. Valves
  if (tokens.includes('5by2') && (tokens.includes('24v') || tokens.includes('24vdc'))) {
    return 'SOL-5-2-24V';
  }
  if (tokens.includes('3by2') && (tokens.includes('230v') || tokens.includes('230vac'))) {
    return 'SOL-3-2-230V';
  }
  if (tokens.includes('ball') && tokens.includes('valve')) {
    const inchMatch = joined.match(/\b(\d+)\s*(?:in|inch|inches)\b/);
    if (inchMatch) {
      return `BALL-VALVE-${inchMatch[1]}IN`;
    }
    if (tokens.includes('2')) {
      return 'BALL-VALVE-2IN';
    }
  }

  // 5. Motors
  if (tokens.includes('motor')) {
    const hpMatch = compact.match(/(\d+)hp/);
    if (hpMatch) {
      const isSinglePhase =
        tokens.includes('single') ||
        tokens.includes('1phase') ||
        tokens.includes('1p') ||
        /\bsingle\s*phase\b|\b1\s*phase\b/.test(joined);
      return isSinglePhase ? `MOTOR-${hpMatch[1]}HP-1P` : `MOTOR-${hpMatch[1]}HP-3P`;
    }
  }

  // 6. Common seals & couplings
  if (compact.includes('25x47x7')) {
    return 'OIL-SEAL-25X47X7';
  }
  if ((tokens.includes('mech') || tokens.includes('mechanical')) && tokens.includes('seal') && compact.includes('32')) {
    return 'MECH-SEAL-32MM';
  }
  if (compact.includes('l095')) {
    return 'COUPLING-L095';
  }

  // 7. Generic fallback: lowercase, stripped punctuation & spaces
  return compact;
}
