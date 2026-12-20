import { describe, expect, it, vi } from 'vitest';
import { runSearchQuery } from '../lib/searchService.js';
import { ESTATE_COORDS } from '../types.js';
import {
  RANKING_CONFIG,
  findMatches,
  haversineKm,
  levenshtein,
  normalize,
  parseBearing,
  rank,
  type MatchCandidate,
} from './index.js';
import { SEED_HOLDERS, SEED_PARTS, SEED_STOCK } from '../seed/data.js';

const SAMPLE_CATALOG: MatchCandidate[] = [
  { id: 'c1', rawName: 'SKF 6205 2RSH', canonicalCode: '6205-2RS', family: 'bearing' },
  { id: 'c2', rawName: 'SKF 6205 2Z bearing', canonicalCode: '6205-ZZ', family: 'bearing' },
  { id: 'c3', rawName: 'NSK 6205-2RS C3', canonicalCode: '6205-2RS-C3', family: 'bearing' },
  { id: 'c4', rawName: 'bearing 6205 (no seal)', canonicalCode: '6205-OPEN', family: 'bearing' },
  { id: 'c5', rawName: '6204rs bearing nbc', canonicalCode: '6204-2RS', family: 'bearing' },
  { id: 'c6', rawName: 'nbc 6206-2rs', canonicalCode: '6206-2RS', family: 'bearing' },
  { id: 'c7', rawName: 'SKF 6305-2RS1 brg', canonicalCode: '6305-2RS', family: 'bearing' },
  { id: 'c8', rawName: '6010 open bearing', canonicalCode: '6010-OPEN', family: 'bearing' },
  { id: 'c9', rawName: 'Fenner V-belt A 42', canonicalCode: 'V-BELT-A42', family: 'belt' },
  { id: 'c10', rawName: 'A48 v belt gates', canonicalCode: 'V-BELT-A48', family: 'belt' },
  { id: 'c11', rawName: 'Omron prox sensor M12 PNP', canonicalCode: 'PROX-M12-PNP', family: 'sensor' },
  { id: 'c12', rawName: 'Festo 5/2 solenoid valve 24vdc', canonicalCode: 'SOL-5-2-24V', family: 'valve' },
  { id: 'c13', rawName: 'Lovejoy spider L-095 PU', canonicalCode: 'COUPLING-L095', family: 'other' },
];

// Exercise the real search service against seeded joined rows without touching a database.
vi.mock('../db.js', async () => {
  const { SEED_HOLDERS, SEED_PARTS, SEED_STOCK } = await import('../seed/data.js');
  return {
    getDb: () => ({
      prepare: () => ({
        all: () => SEED_STOCK.map((stock) => {
          const holder = SEED_HOLDERS.find((h) => h.id === stock.holder_id)!;
          const part = SEED_PARTS.find((p) => p.id === stock.part_id);
          return {
            ...stock,
            stock_id: stock.id,
            last_confirmed_at: new Date(Date.now() - stock.minutes_ago * 60_000).toISOString(),
            stock_simulated: 1,
            holder_name: holder.name,
            holder_type: holder.type,
            estate: holder.estate,
            lat: holder.lat,
            lng: holder.lng,
            trust_score: holder.trust_score,
            verified: Number(holder.verified),
            avg_response_min: holder.avg_response_min,
            canonical_code: part?.canonical_code ?? null,
            family: part?.family ?? null,
            part_name: part?.name ?? null,
            specs_json: JSON.stringify(part?.specs ?? {}),
          };
        }),
      }),
    }),
  };
});

describe('matcher edge regressions', () => {
  it.each([
    ['NSK 6205DDU C3', '6205-2RS-C3'],
    ['FAG 6205-2ZR-C3', '6205-ZZ-C3'],
    ['NTN 6205LLU C3', '6205-2RS-C3'],
    ['NTN 6205LLB C3', '6205-2RS-C3'],
    ['Timken 6205-PP C3', '6205-2RS-C3'],
  ])('preserves seal and clearance for %s', (query, code) => {
    expect(normalize(query)).toBe(code);
    const result = findMatches(query, [
      ...SAMPLE_CATALOG,
      { id: 'zz-c3', rawName: '6205-ZZ-C3', canonicalCode: '6205-ZZ-C3', family: 'bearing' },
    ]);
    expect(result.exact.map((m) => m.candidate.canonicalCode)).toEqual([code]);
    const normal = result.equivalents.find((m) => m.candidate.id === 'c1')!;
    expect(normal.swapSafety?.safe).toBe('verify');
    expect(normal.swapSafety?.checks.some((c) =>
      c.label.includes('Clearance') && c.detail.includes('ISO 5753-1') && c.detail.includes('seizure')
    )).toBe(true);
  });

  it.each(['6205', '६२०५ बेयरिंग'])('requires seal verification for %s', (query) => {
    const result = findMatches(query, SAMPLE_CATALOG);
    expect(result.normalizedQuery).toBe('6205');
    expect(result.exact).toEqual([]);
    expect(result.equivalents.length).toBeGreaterThan(0);
    for (const match of result.equivalents) {
      expect(match.swapSafety?.safe).toBe('verify');
      expect(match.swapSafety?.checks.some((c) => c.label === 'Seal type not specified')).toBe(true);
    }
  });

  it('reports both seal and clearance differences without calling them exact', () => {
    const result = findMatches('6205-2RS', [
      { id: 'both', rawName: '6205-ZZ-C3', canonicalCode: '6205-ZZ-C3', family: 'bearing' },
    ]);
    expect(result.exact).toEqual([]);
    expect(result.equivalents).toHaveLength(1);
    expect(result.equivalents[0].swapSafety?.safe).toBe('verify');
    expect(result.equivalents[0].swapSafety?.checks.map((c) => c.label)).toEqual([
      'Seal difference (2RS vs ZZ)', 'Clearance difference (C0 vs C3)',
    ]);
  });

  it.each(['6204-2RS', '6205-2RS'])('keeps different bearing dimensions reference-only for %s', (query) => {
    const result = findMatches(query, SAMPLE_CATALOG);
    const other = query.startsWith('6204') ? 'c1' : 'c5';
    expect([...result.exact, ...result.equivalents].some((m) => m.candidate.id === other)).toBe(false);
    expect(result.similar.find((m) => m.candidate.id === other)?.note).toBe('Not a match, for reference only');
  });

  it('does not infer a bearing match from conflicting belt text in 6204 पटटा', () => {
    expect(parseBearing('6204 पटटा')).toBeNull();
    const result = findMatches('6204 पटटा', SAMPLE_CATALOG);
    expect([...result.exact, ...result.equivalents]).toEqual([]);
  });

  it('resolves the abbreviated solenoid query deterministically', () => {
    const result = findMatches('solenoid vlv 5/2 24vdc', SAMPLE_CATALOG);
    expect(result.normalizedQuery).toBe('SOL-5-2-24V');
    expect(result.strategy).toBe('canonical_exact');
    expect(result.exact.map((m) => m.candidate.id)).toEqual(['c12']);
    expect(result.equivalents).toEqual([]);
  });

  it.each(['bearing', 'sensor'])('does not declare generic %s queries safe exact matches', (query) => {
    const result = findMatches(query, SAMPLE_CATALOG);
    expect(result.exact).toEqual([]);
    expect(result.equivalents.length + result.similar.length).toBeGreaterThan(0);
    expect(result.equivalents.every((m) => m.swapSafety?.safe === 'verify')).toBe(true);
  });

  it('requires verification when the candidate seal is unknown', () => {
    const result = findMatches('6205-OPEN', [
      { id: 'unknown', rawName: '6205 bearing', canonicalCode: '6205', family: 'bearing' },
    ]);
    expect(result.exact).toEqual([]);
    expect(result.equivalents).toHaveLength(1);
    expect(result.equivalents[0].swapSafety?.safe).toBe('verify');
    expect(result.equivalents[0].swapSafety?.checks.some((c) => c.label.includes('not specified'))).toBe(true);
  });

  it.each(['normal', 'line_down'] as const)('sorts zero stock last under %s even with better logistics', (urgency) => {
    const now = Date.parse('2026-12-20T12:00:00Z');
    const common = { lastConfirmedAt: new Date(now).toISOString(), name: 'Stock' };
    const result = rank([
      { ...common, holderId: 'empty', lat: 21.1, lng: 78.99, qty: 0, trustScore: 100, avgResponseMin: 0 },
      { ...common, holderId: 'available', lat: 20.9, lng: 79.1, qty: 1, trustScore: 0, avgResponseMin: 45 },
    ], { lat: 21.1, lng: 78.99 }, urgency, now);
    expect(result[0].item.holderId).toBe('available');
    expect(result[1].item.holderId).toBe('empty');
    expect(result[1].score).toBeGreaterThan(result[0].score);
  });
});

describe('search service estate warnings', () => {
  it.each([
    ['outside', ESTATE_COORDS.Hingna, true],
    ['inside', ESTATE_COORDS.MIHAN, false],
  ] as const)('sets MIHAN warnings when searching from %s', (_name, location, expected) => {
    const result = runSearchQuery({ q: '6205-2RS', ...location, urgency: 'line_down' });
    const mihan = result.rescueRanked.filter((item) => item.estate === 'MIHAN');
    expect(mihan.length).toBeGreaterThan(0);
    for (const item of [...result.exact, ...result.equivalents, ...result.rescueRanked, ...result.similar]) {
      const warning = item.estate === 'MIHAN' && expected;
      expect(item.sezWarning).toBe(warning);
      if (item.matchType !== 'similar') {
        expect(item.reasons.some((reason) => reason.includes('MIHAN SEZ'))).toBe(warning);
      }
    }
  });
});

describe('normalize', () => {
  it('resolves all five required 6205-2RS variants', () => {
    const inputs = [
      '6205 2RS',
      '6205-2rs',
      'bearing 6205rs',
      'SKF 6205 2RSH',
      '6205 RS bearing',
    ];
    for (const input of inputs) {
      expect(normalize(input)).toBe('6205-2RS');
    }
  });

  it('normalizes brand aliases (FAG, NBC, NSK, NTN, Timken, local) and typos', () => {
    expect(normalize('FAG bearing 6205-2rs')).toBe('6205-2RS');
    expect(normalize('NBC 6205 rs berng')).toBe('6205-2RS');
    expect(normalize('NSK 6205-2RS C3')).toBe('6205-2RS-C3');
    expect(normalize('NTN 6205-2Z surplus')).toBe('6205-ZZ');
    expect(normalize('6205 open type Timken')).toBe('6205-OPEN');
    expect(normalize('local 6204 2rs brng')).toBe('6204-2RS');
    expect(normalize('6205zz metal shield brg')).toBe('6205-ZZ');
    expect(normalize('bearing 6205 (no seal)')).toBe('6205-OPEN');
  });

  it('normalizes metal shield variants (Z, 2Z, ZZ) and clearance (C3, C0)', () => {
    expect(normalize('6205z')).toBe('6205-ZZ');
    expect(normalize('6205 2z')).toBe('6205-ZZ');
    expect(normalize('6205-ZZ')).toBe('6205-ZZ');
    expect(normalize('fag 6205 z c3 clearance')).toBe('6205-ZZ-C3');
    expect(normalize('6205-2rs c0')).toBe('6205-2RS');
  });

  it('normalizes non-bearing parts (belts, sensors, valves, motors, seals, couplings)', () => {
    expect(normalize('Fenner V-belt A 42')).toBe('V-BELT-A42');
    expect(normalize('vbelt B-52')).toBe('V-BELT-B52');
    expect(normalize('Omron prox snsr M12 PNP')).toBe('PROX-M12-PNP');
    expect(normalize('Janatics sol vlv 5/2 24V')).toBe('SOL-5-2-24V');
    expect(normalize('Kirloskar motor 2 hp 415V')).toBe('MOTOR-2HP-3P');
    expect(normalize('rotary seal 25*47*7')).toBe('OIL-SEAL-25X47X7');
    expect(normalize('Lovejoy spider L-095 PU')).toBe('COUPLING-L095');
  });

  it('normalizes cross-brand bearing seal suffixes (FAG, NSK, NTN, Timken) and Devanagari/Indic terms', () => {
    expect(normalize('FAG 6205-2RSR')).toBe('6205-2RS');
    expect(normalize('FAG 6205-2ZR')).toBe('6205-ZZ');
    expect(normalize('NSK 6205DDU')).toBe('6205-2RS');
    expect(normalize('NTN 6205LLU')).toBe('6205-2RS');
    expect(normalize('NTN 6205LLB')).toBe('6205-2RS');
    expect(normalize('Timken 6205-PP')).toBe('6205-2RS');
    expect(normalize('Koyo 6205 2RS C3')).toBe('6205-2RS-C3');
    expect(normalize('६२०५ 2rs बेयरिंग')).toBe('6205-2RS');
    expect(normalize('पट्टा A ४२')).toBe('V-BELT-A42');
    expect(normalize('patta A42')).toBe('V-BELT-A42');
  });

  it('strips punctuation and spaces on unrecognized free text', () => {
    expect(normalize('  Custom Flange!  ')).toBe('customflange');
    expect(normalize('')).toBe('');
  });
});

describe('parseBearing', () => {
  it('extracts series, dimensions, seal, and clearance for 6205-2RS', () => {
    expect(parseBearing('SKF 6205 2RSH')).toEqual({
      baseCode: '6205',
      canonicalCode: '6205-2RS',
      series: '62xx',
      boreMm: 25,
      odMm: 52,
      widthMm: 15,
      seal: '2RS',
      clearance: 'C0',
      sealSpecified: true,
    });
  });

  it('supports 60xx, 62xx, and 63xx lookup table entries', () => {
    const b6004 = parseBearing('6004-2RS');
    expect(b6004?.series).toBe('60xx');
    expect([b6004?.boreMm, b6004?.odMm, b6004?.widthMm]).toEqual([20, 42, 12]);

    const b6305 = parseBearing('6305-ZZ-C3');
    expect(b6305?.series).toBe('63xx');
    expect([b6305?.boreMm, b6305?.odMm, b6305?.widthMm]).toEqual([25, 62, 17]);
    expect(b6305?.seal).toBe('ZZ');
    expect(b6305?.clearance).toBe('C3');
  });

  it('marks bare bearing code as sealSpecified: false', () => {
    const bare = parseBearing('6205');
    expect(bare?.canonicalCode).toBe('6205');
    expect(bare?.sealSpecified).toBe(false);
    expect(bare?.boreMm).toBe(25);
  });

  it('returns null for non-bearing strings and out-of-range codes', () => {
    expect(parseBearing('V-BELT-A42')).toBeNull();
    expect(parseBearing('6215-2RS')).toBeNull();
    expect(parseBearing('')).toBeNull();
  });
});

describe('findMatches', () => {
  it('separates exact 6205-2RS, equivalents (ZZ, C3, open), and reference-only similar sizes', () => {
    const result = findMatches('6205 2rs bearing', SAMPLE_CATALOG);

    expect(result.strategy).toBe('bearing_exact');
    expect(result.exact.map((m) => m.candidate.id)).toEqual(['c1']);
    expect(result.equivalents.map((m) => m.candidate.id).sort()).toEqual(['c2', 'c3', 'c4']);

    // Different dimensions must NOT appear in equivalents
    const equivIds = new Set(result.equivalents.map((m) => m.candidate.id));
    expect(equivIds.has('c5')).toBe(false); // 6204
    expect(equivIds.has('c6')).toBe(false); // 6206
    expect(equivIds.has('c7')).toBe(false); // 6305

    // Nearby sizes (6204, 6206, 6305 same bore) appear as reference only; far-off 6010 excluded
    const similarIds = result.similar.map((m) => m.candidate.id);
    expect(similarIds).toContain('c5');
    expect(similarIds).toContain('c6');
    expect(similarIds).toContain('c7');
    expect(similarIds).not.toContain('c8');
    for (const s of result.similar) {
      expect(s.note).toBe('Not a match, for reference only');
    }
  });

  it('attaches swapSafety verify checks for 2RS vs ZZ and C3 vs normal', () => {
    const result = findMatches('6205-2RS', SAMPLE_CATALOG);
    const zzMatch = result.equivalents.find((m) => m.candidate.id === 'c2');
    expect(zzMatch?.swapSafety?.safe).toBe('verify');
    expect(zzMatch?.swapSafety?.checks[0].detail.toLowerCase()).toContain('friction');
    expect(zzMatch?.swapSafety?.checks[0].detail.toLowerCase()).toContain('rpm');

    const c3Match = result.equivalents.find((m) => m.candidate.id === 'c3');
    expect(c3Match?.swapSafety?.safe).toBe('verify');
    expect(c3Match?.swapSafety?.checks[0].detail.toLowerCase()).toContain('thermal expansion');
  });

  it('flags unspecified seal as verify when querying bare 6205', () => {
    const result = findMatches('6205', SAMPLE_CATALOG);
    expect(result.exact).toHaveLength(0);
    expect(result.equivalents.length).toBeGreaterThanOrEqual(3);
    for (const eq of result.equivalents) {
      expect(eq.swapSafety?.safe).toBe('verify');
      expect(eq.swapSafety?.checks.some((c) => c.label.toLowerCase().includes('not specified'))).toBe(true);
    }
  });

  it('handles non-bearing canonical matches with same-family reference items', () => {
    const result = findMatches('v belt A42', SAMPLE_CATALOG);
    expect(result.strategy).toBe('canonical_exact');
    expect(result.exact.map((m) => m.candidate.id)).toEqual(['c9']);
    expect(result.similar.map((m) => m.candidate.id)).toEqual(['c10']);
  });

  it('uses fuzzy fallback with Levenshtein <= 2 when no canonical code parses', () => {
    expect(levenshtein('lovejy', 'lovejoy')).toBe(1);
    const result = findMatches('lovejy spidr', SAMPLE_CATALOG);
    expect(result.strategy).toBe('fuzzy');
    expect(result.equivalents.map((m) => m.candidate.id)).toContain('c13');
    expect(result.equivalents[0].swapSafety?.safe).toBe('verify');
  });
});

describe('rank', () => {
  const hingna = { lat: 21.1, lng: 78.99 };
  const nowMs = Date.parse('2026-12-20T12:00:00.000Z');

  it('has single-config weights summing to 1.0 for normal and line_down', () => {
    const sum = (obj: Record<string, number>) =>
      Object.values(obj).reduce((acc, v) => acc + v, 0);
    expect(sum(RANKING_CONFIG.weights.normal)).toBeCloseTo(1, 5);
    expect(sum(RANKING_CONFIG.weights.line_down)).toBeCloseTo(1, 5);
  });

  it('computes accurate haversine distances for the Hingna demo scenario', () => {
    const h01 = SEED_HOLDERS.find((h) => h.id === 'h-01')!;
    const h10 = SEED_HOLDERS.find((h) => h.id === 'h-10')!;
    expect(haversineKm(hingna, { lat: h01.lat, lng: h01.lng })).toBeCloseTo(2.97, 1);
    expect(haversineKm(hingna, { lat: h10.lat, lng: h10.lng })).toBeCloseTo(8.97, 1);
  });

  it('ranks closer, fresher, faster, trusted holders higher with readable reasons', () => {
    const ranked = rank(
      [
        {
          holderId: 'far-stale',
          name: 'Far Stale Unit',
          lat: 20.92,
          lng: 78.95,
          qty: 2,
          lastConfirmedAt: new Date(nowMs - 48 * 60 * 60_000).toISOString(),
          trustScore: 70,
          avgResponseMin: 25,
        },
        {
          holderId: 'near-fresh',
          name: 'Near Fresh Dealer',
          lat: 21.12,
          lng: 79.009,
          qty: 6,
          lastConfirmedAt: new Date(nowMs - 20 * 60_000).toISOString(),
          trustScore: 91,
          avgResponseMin: 8,
        },
      ],
      hingna,
      'normal',
      nowMs
    );

    expect(ranked[0].item.holderId).toBe('near-fresh');
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[0].reasons[0]).toMatch(/3\.0 km, confirmed 20 min ago, responds in ~8 min/);
  });

  it('penalizes zero quantity and boosts fast response under line_down urgency', () => {
    const ranked = rank(
      [
        {
          holderId: 'slow-trusted',
          name: 'Slow Trusted',
          lat: 21.105,
          lng: 78.995,
          qty: 5,
          lastConfirmedAt: new Date(nowMs - 30 * 60_000).toISOString(),
          trustScore: 99,
          avgResponseMin: 40,
        },
        {
          holderId: 'fast-good',
          name: 'Fast Good',
          lat: 21.105,
          lng: 78.995,
          qty: 5,
          lastConfirmedAt: new Date(nowMs - 30 * 60_000).toISOString(),
          trustScore: 78,
          avgResponseMin: 5,
        },
        {
          holderId: 'zero-qty',
          name: 'Zero Qty',
          lat: 21.105,
          lng: 78.995,
          qty: 0,
          lastConfirmedAt: new Date(nowMs - 5 * 60_000).toISOString(),
          trustScore: 95,
          avgResponseMin: 5,
        },
      ],
      hingna,
      'line_down',
      nowMs
    );

    expect(ranked[0].item.holderId).toBe('fast-good');
    expect(ranked[ranked.length - 1].item.holderId).toBe('zero-qty');
    expect(ranked[ranked.length - 1].scoreBreakdown.availability).toBe(0);
  });
});

describe('seed data integration with matcher', () => {
  it('enforces the Hingna 6205-2RS demo scenario (no exact < 5 km, ZZ at ~3 km, exact at ~9 km)', () => {
    const partsById = new Map(SEED_PARTS.map((p) => [p.id, p]));
    const holdersById = new Map(SEED_HOLDERS.map((h) => [h.id, h]));
    const catalog = SEED_STOCK.map((s) => {
      const part = s.part_id ? partsById.get(s.part_id) : undefined;
      return {
        id: s.id,
        holderId: s.holder_id,
        rawName: s.raw_name,
        canonicalCode: part?.canonical_code ?? null,
        family: part?.family ?? 'other',
      };
    });

    const matches = findMatches('6205 2rs bearing', catalog);
    const hingna = { lat: 21.1, lng: 78.99 };

    const exactDistances = matches.exact.map((m) => {
      const h = holdersById.get(m.candidate.holderId)!;
      return { id: h.id, type: h.type, km: haversineKm(hingna, { lat: h.lat, lng: h.lng }) };
    });
    expect(exactDistances.every((d) => d.km > 5)).toBe(true);
    expect(exactDistances.some((d) => d.type === 'closed_unit' && d.km >= 8 && d.km <= 10)).toBe(true);

    const dealerZZ = matches.equivalents.find(
      (m) => m.candidate.canonicalCode === '6205-ZZ' && m.candidate.holderId === 'h-01'
    );
    expect(dealerZZ).toBeDefined();
    expect(dealerZZ?.swapSafety?.safe).toBe('verify');
  });
});

describe('QA regression fixes (Member 2 report)', () => {
  it('distinguishes valve sizes, motor phase, and C2/C4/C5 bearing clearances', () => {
    expect(normalize('ball valve 1 inch')).toBe('BALL-VALVE-1IN');
    expect(normalize('ball valve 2 inch')).toBe('BALL-VALVE-2IN');
    expect(normalize('motor 2HP single phase')).toBe('MOTOR-2HP-1P');
    expect(normalize('motor 2HP 3 phase')).toBe('MOTOR-2HP-3P');
    expect(normalize('6205-2RS-C4')).toBe('6205-2RS-C4');
    expect(normalize('6205-2RS-C2')).toBe('6205-2RS-C2');
    expect(parseBearing('6205-2RS-C4')?.clearance).toBe('C4');
  });

  it('never matches 6205-2RS-C4 as exact 6205-2RS C0 stock', () => {
    const res = findMatches('6205-2RS-C4', [
      { id: 'c1', rawName: 'SKF 6205-2RS', canonicalCode: '6205-2RS', family: 'bearing' },
    ]);
    expect(res.exact).toHaveLength(0);
    expect(res.equivalents).toHaveLength(1);
    expect(res.equivalents[0].swapSafety?.safe).toBe('verify');
    expect(res.equivalents[0].swapSafety?.checks.some((c) => c.label.includes('C4 vs C0'))).toBe(true);
  });

  it('never fuzzy-matches unsupported bearing code 6211-2RS to other bearing sizes', () => {
    const res = findMatches('6211-2RS', [
      { id: 'c1', rawName: 'SKF 6205-2RS bearing', canonicalCode: '6205-2RS', family: 'bearing' },
      { id: 'c2', rawName: 'FAG 6206-2RS bearing', canonicalCode: '6206-2RS', family: 'bearing' },
    ]);
    expect(res.exact).toHaveLength(0);
    expect(res.equivalents).toHaveLength(0);
  });
});
