import type { PartFamily } from '../types.js';
import { cleanTokens, normalize, parseBearing, type ParsedBearing } from './normalize.js';
import { fuzzyMatch } from './fuzzy.js';

export interface MatchCandidate {
  id: string;
  rawName: string;
  canonicalCode: string | null;
  family: PartFamily;
}

export interface SwapCheck {
  label: string;
  detail: string;
}

export interface SwapSafety {
  safe: boolean | 'verify';
  checks: SwapCheck[];
}

export interface MatchItem<T extends MatchCandidate = MatchCandidate> {
  candidate: T;
  matchType: 'exact' | 'equivalent' | 'similar';
  confidence: number;
  swapSafety?: SwapSafety;
  note?: string;
}

export interface FindMatchesResult<T extends MatchCandidate = MatchCandidate> {
  query: string;
  normalizedQuery: string;
  parsedBearing: ParsedBearing | null;
  strategy: 'bearing_exact' | 'canonical_exact' | 'fuzzy';
  exact: MatchItem<T>[];
  equivalents: MatchItem<T>[];
  similar: MatchItem<T>[];
}

const REFERENCE_NOTE = 'Not a match, for reference only';

function evaluateBearingSwapSafety(
  wanted: ParsedBearing,
  candidate: ParsedBearing
): SwapSafety {
  const checks: SwapCheck[] = [];

  if (!wanted.sealSpecified) {
    checks.push({
      label: 'Seal type not specified',
      detail: `Confirm whether your machine needs contact seals (2RS), metal shields (ZZ), or open bearing. This item is ${candidate.seal}.`,
    });
  } else if (!candidate.sealSpecified) {
    checks.push({
      label: 'Candidate seal type not specified',
      detail: `Confirm the stock seal type before fitting. Your machine requires ${wanted.seal}; the stock description does not specify a seal.`,
    });
  } else if (wanted.seal !== candidate.seal) {
    const pair = new Set([wanted.seal, candidate.seal]);
    if (pair.has('2RS') && pair.has('ZZ')) {
      checks.push({
        label: 'Seal difference (2RS vs ZZ)',
        detail:
          'Contact seal (2RS) adds friction and heat and lowers permissible speed; metal shield (ZZ) lets in more fine dust and moisture. Check shaft RPM and environment.',
      });
    } else if (pair.has('open')) {
      checks.push({
        label: `Open vs sealed bearing (${wanted.seal} vs ${candidate.seal})`,
        detail:
          'Open bearings lose grease faster and have zero dust/moisture protection; sealed bearings add friction and limit speed. Verify lubrication and housing seals.',
      });
    }
  }

  if (wanted.clearance !== candidate.clearance) {
    checks.push({
      label: `Clearance difference (${wanted.clearance} vs ${candidate.clearance})`,
      detail:
        'C3 clearance allows more thermal expansion and tighter interference fits than normal (C0/CN) under ISO 5753-1 (6205: 13–28 µm vs 5–20 µm). Never fit normal clearance in a hot motor specified for C3 — risk of seizure.',
    });
  }

  if (checks.length === 0) {
    return { safe: true, checks: [] };
  }

  return { safe: 'verify', checks };
}

function isNearbyBearingSize(wanted: ParsedBearing, candidate: ParsedBearing): boolean {
  if (wanted.baseCode === candidate.baseCode) return false;
  const wantedSizeNum = Number(wanted.baseCode.slice(2));
  const candSizeNum = Number(candidate.baseCode.slice(2));
  const sameSeriesNearby =
    wanted.series === candidate.series && Math.abs(wantedSizeNum - candSizeNum) <= 1;
  const sameBoreDifferentSeries =
    wanted.boreMm === candidate.boreMm && wanted.series !== candidate.series;
  return sameSeriesNearby || sameBoreDifferentSeries;
}

/**
 * Classifies catalog/stock items into exact matches, dimension-equivalent swap options
 * (with explicit swapSafety checks), and reference-only similar items.
 *
 * Pure deterministic function: zero DB or network access.
 */
export function findMatches<T extends MatchCandidate>(
  query: string,
  catalog: T[]
): FindMatchesResult<T> {
  const normalizedQuery = normalize(query);
  const parsedWanted = parseBearing(query);

  const exact: MatchItem<T>[] = [];
  const equivalents: MatchItem<T>[] = [];
  const similar: MatchItem<T>[] = [];

  if (!normalizedQuery) {
    return {
      query,
      normalizedQuery: '',
      parsedBearing: null,
      strategy: 'fuzzy',
      exact,
      equivalents,
      similar,
    };
  }

  // Strategy 1: Bearing deterministic dimension + seal/clearance match
  if (parsedWanted) {
    for (const candidate of catalog) {
      const candBearing =
        parseBearing(candidate.canonicalCode ?? '') ?? parseBearing(candidate.rawName);
      if (!candBearing) continue;

      const sameDims =
        candBearing.boreMm === parsedWanted.boreMm &&
        candBearing.odMm === parsedWanted.odMm &&
        candBearing.widthMm === parsedWanted.widthMm;

      if (sameDims) {
        const sameSeal = parsedWanted.sealSpecified && candBearing.sealSpecified && candBearing.seal === parsedWanted.seal;
        const sameClearance = candBearing.clearance === parsedWanted.clearance;

        if (sameSeal && sameClearance) {
          exact.push({
            candidate,
            matchType: 'exact',
            confidence: 1,
            swapSafety: { safe: true, checks: [] },
          });
        } else {
          equivalents.push({
            candidate,
            matchType: 'equivalent',
            confidence: parsedWanted.sealSpecified ? 0.85 : 0.8,
            swapSafety: evaluateBearingSwapSafety(parsedWanted, candBearing),
          });
        }
      } else if (isNearbyBearingSize(parsedWanted, candBearing)) {
        // Different dimensions are NEVER equivalent — shown only as reference
        similar.push({
          candidate,
          matchType: 'similar',
          confidence: 0.35,
          note: REFERENCE_NOTE,
        });
      }
    }

    return {
      query,
      normalizedQuery,
      parsedBearing: parsedWanted,
      strategy: 'bearing_exact',
      exact,
      equivalents,
      similar,
    };
  }

  // Strategy 2: Non-bearing canonical code exact match (e.g. V-BELT-A42, PROX-M12-PNP)
  const isCanonicalCode = /^[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(normalizedQuery);
  if (isCanonicalCode) {
    let matchedFamily: PartFamily | null = null;
    for (const candidate of catalog) {
      const candCode = candidate.canonicalCode ?? normalize(candidate.rawName);
      if (candCode === normalizedQuery) {
        exact.push({
          candidate,
          matchType: 'exact',
          confidence: 1,
          swapSafety: { safe: true, checks: [] },
        });
        matchedFamily = candidate.family;
      }
    }

    if (matchedFamily) {
      for (const candidate of catalog) {
        const candCode = candidate.canonicalCode ?? normalize(candidate.rawName);
        if (candCode !== normalizedQuery && candidate.family === matchedFamily) {
          similar.push({
            candidate,
            matchType: 'similar',
            confidence: 0.3,
            note: REFERENCE_NOTE,
          });
        }
      }
    }

    return {
      query,
      normalizedQuery,
      parsedBearing: null,
      strategy: 'canonical_exact',
      exact,
      equivalents,
      similar,
    };
  }

  // Strategy 3: Fuzzy fallback (token overlap + Levenshtein <= 2)
  const queryTokens = cleanTokens(query);
  const beltQuery = queryTokens.some((token) => ['vbelt', 'belt', 'section'].includes(token));
  // Unsupported bearing-shaped codes (e.g. 6211-2RS outside lookup table) must NEVER fuzzy-match different bearing sizes as equivalent
  const unsupportedBearingCode = queryTokens.join('').match(/(6[023]\d{2})/)?.[1] ?? null;

  for (const candidate of catalog) {
    if (beltQuery && candidate.family !== 'belt') continue;
    if (unsupportedBearingCode) {
      const candBearingCode = candidate.canonicalCode?.match(/(6[023]\d{2})/)?.[1] ?? candidate.rawName.match(/(6[023]\d{2})/)?.[1] ?? null;
      if (candBearingCode && candBearingCode !== unsupportedBearingCode) {
        continue;
      }
    }
    const fuzzy = fuzzyMatch(query, candidate.rawName, candidate.canonicalCode);
    if (!fuzzy.matched) continue;

    // Token containment alone is insufficient evidence of a specific part identity.
    const sameIdentity = /\d/.test(normalizedQuery) &&
      normalizedQuery === normalize(candidate.canonicalCode ?? candidate.rawName);
    if (sameIdentity && fuzzy.minDistance === 0 && fuzzy.score >= 0.99) {
      exact.push({
        candidate,
        matchType: 'exact',
        confidence: 0.95,
        swapSafety: { safe: true, checks: [] },
      });
    } else if (fuzzy.score >= 0.55) {
      equivalents.push({
        candidate,
        matchType: 'equivalent',
        confidence: fuzzy.score,
        swapSafety: {
          safe: 'verify',
          checks: [
            {
              label: 'Fuzzy text match',
              detail: 'Matched by spelling similarity. Confirm exact part code and specs before dispatch.',
            },
          ],
        },
      });
    } else {
      similar.push({
        candidate,
        matchType: 'similar',
        confidence: fuzzy.score,
        note: REFERENCE_NOTE,
      });
    }
  }

  equivalents.sort((a, b) => b.confidence - a.confidence);
  similar.sort((a, b) => b.confidence - a.confidence);

  return {
    query,
    normalizedQuery,
    parsedBearing: null,
    strategy: 'fuzzy',
    exact,
    equivalents,
    similar,
  };
}
