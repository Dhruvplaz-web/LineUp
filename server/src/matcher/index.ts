export { BEARING_DIMENSIONS, type BearingDimensions } from './bearingTable.js';
export {
  cleanTokens,
  normalize,
  parseBearing,
  type BearingClearance,
  type BearingSeal,
  type ParsedBearing,
} from './normalize.js';
export { fuzzyMatch, levenshtein, tokenOverlap, type FuzzyResult } from './fuzzy.js';
export {
  findMatches,
  type FindMatchesResult,
  type MatchCandidate,
  type MatchItem,
  type SwapCheck,
  type SwapSafety,
} from './findMatches.js';
export {
  RANKING_CONFIG,
  estimateEtaMin,
  formatConfirmedAgo,
  haversineKm,
  rank,
  type GeoPoint,
  type RankableHolder,
  type RankedHolder,
  type ScoreBreakdown,
} from './rank.js';
