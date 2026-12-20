import { cleanTokens } from './normalize.js';

/**
 * Computes classic Levenshtein edit distance between two strings (space-optimized).
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,      // deletion
        curr[j - 1] + 1,  // insertion
        prev[j - 1] + cost // substitution
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

/**
 * Computes token overlap relative to the query length (0..1).
 * A token matches if identical or within edit distance <= 2 (for tokens of length >= 4).
 */
export function tokenOverlap(queryTokens: string[], targetTokens: string[]): {
  score: number;
  minDistance: number;
} {
  if (queryTokens.length === 0 || targetTokens.length === 0) {
    return { score: 0, minDistance: Infinity };
  }

  let matchedWeight = 0;
  let globalMinDist = Infinity;

  for (const qt of queryTokens) {
    let bestDist = Infinity;
    for (const tt of targetTokens) {
      const d = levenshtein(qt, tt);
      if (d < bestDist) bestDist = d;
      if (d === 0) break;
    }
    if (bestDist < globalMinDist) globalMinDist = bestDist;

    if (bestDist === 0) {
      matchedWeight += 1;
    } else if (qt.length >= 4 && bestDist <= 1) {
      matchedWeight += 0.8;
    } else if (qt.length >= 5 && bestDist <= 2) {
      matchedWeight += 0.6;
    }
  }

  return {
    score: Math.min(1, matchedWeight / queryTokens.length),
    minDistance: globalMinDist,
  };
}

export interface FuzzyResult {
  matched: boolean;
  score: number;
  minDistance: number;
}

/**
 * Evaluates fuzzy similarity against both raw_name and canonical_code using
 * token overlap plus Levenshtein distance <= 2.
 */
export function fuzzyMatch(
  query: string,
  rawName: string,
  canonicalCode?: string | null
): FuzzyResult {
  const qTokens = cleanTokens(query, { stripBrands: false });
  if (qTokens.length === 0) {
    return { matched: false, score: 0, minDistance: Infinity };
  }

  const rawTokens = cleanTokens(rawName, { stripBrands: false });
  const codeTokens = canonicalCode ? cleanTokens(canonicalCode, { stripBrands: false }) : [];
  const combinedTokens = [...new Set([...rawTokens, ...codeTokens])];

  const overlap = tokenOverlap(qTokens, combinedTokens);

  const qCompact = qTokens.join('');
  const rawCompact = rawTokens.join('');
  const codeCompact = codeTokens.join('');

  const compactDistances = [
    qCompact && rawCompact ? levenshtein(qCompact, rawCompact) : Infinity,
    qCompact && codeCompact ? levenshtein(qCompact, codeCompact) : Infinity,
  ];
  const minCompactDist = Math.min(...compactDistances);
  const minDistance = Math.min(overlap.minDistance, minCompactDist);

  // Match if strong token overlap or close Levenshtein distance (<= 2)
  const matched =
    overlap.score >= 0.45 ||
    (qCompact.length >= 3 && minCompactDist <= 2) ||
    (qTokens.some((t) => t.length >= 4) && overlap.minDistance <= 2 && overlap.score >= 0.3);

  const distanceBonus =
    minCompactDist === 0 ? 1 : minCompactDist === 1 ? 0.9 : minCompactDist === 2 ? 0.75 : 0;
  const score = Math.max(overlap.score, distanceBonus);

  return {
    matched,
    score: Number(score.toFixed(3)),
    minDistance,
  };
}
