import { getDb } from '../db.js';
import {
  RANKING_CONFIG,
  findMatches,
  haversineKm,
  rank,
  type MatchCandidate,
  type RankableHolder,
  type ScoreBreakdown,
  type SwapSafety,
} from '../matcher/index.js';
import { ESTATE_COORDS, type Estate, type HolderType, type PartFamily, type StockCondition, type StockSource, type Urgency } from '../types.js';

interface JoinedStockRow {
  stock_id: string;
  holder_id: string;
  part_id: string | null;
  raw_name: string;
  qty: number;
  unit: string;
  condition: StockCondition;
  surplus_only: number;
  last_confirmed_at: string;
  source: StockSource;
  human_confirmed: number;
  stock_simulated: number;
  holder_name: string;
  holder_type: HolderType;
  estate: Estate;
  lat: number;
  lng: number;
  trust_score: number;
  verified: number;
  avg_response_min: number;
  canonical_code: string | null;
  family: PartFamily | null;
  part_name: string | null;
  specs_json: string | null;
}

interface EnrichedCandidate extends MatchCandidate, RankableHolder {
  stockId: string;
  partId: string | null;
  holderType: HolderType;
  estate: Estate;
  verified: boolean;
  unit: string;
  condition: StockCondition;
  surplusOnly: boolean;
  source: StockSource;
  humanConfirmed: boolean;
  partName: string | null;
  specs: Record<string, string | number>;
  simulated: boolean;
}

export interface SearchResultItem {
  stockId: string;
  holderId: string;
  holderName: string;
  holderType: HolderType;
  estate: Estate;
  lat: number;
  lng: number;
  verified: boolean;
  trustScore: number;
  avgResponseMin: number;
  contactPhone: string;
  contactHidden: boolean;
  partId: string | null;
  canonicalCode: string | null;
  partName: string | null;
  family: PartFamily;
  rawName: string;
  qty: number;
  unit: string;
  condition: StockCondition;
  surplusOnly: boolean;
  source: StockSource;
  humanConfirmed: boolean;
  lastConfirmedAt: string;
  confirmedMinutesAgo: number;
  freshnessStatus: 'green' | 'amber' | 'red';
  matchType: 'exact' | 'equivalent' | 'similar';
  matchLabel: 'Exact' | 'Safe equivalent' | 'Verify before swapping' | 'Reference only';
  confidence: number;
  swapSafety?: SwapSafety;
  note?: string;
  score: number;
  scoreBreakdown?: ScoreBreakdown;
  distanceKm: number;
  etaMin: number;
  sezWarning: boolean;
  reasons: string[];
  simulated: boolean;
}

function getFreshnessStatus(
  confirmedMinutesAgo: number,
  humanConfirmed: boolean
): 'green' | 'amber' | 'red' {
  const days = confirmedMinutesAgo / (60 * 24);
  if (days > 30) return 'red';
  if (days > 7 || !humanConfirmed) return 'amber';
  return 'green';
}

function getMatchLabel(
  matchType: 'exact' | 'equivalent' | 'similar',
  swapSafety?: SwapSafety
): SearchResultItem['matchLabel'] {
  if (matchType === 'exact') return 'Exact';
  if (matchType === 'similar') return 'Reference only';
  return swapSafety?.safe === true ? 'Safe equivalent' : 'Verify before swapping';
}

export function runSearchQuery(params: {
  q: string;
  lat: number;
  lng: number;
  urgency: Urgency;
}) {
  const { q, lat, lng, urgency } = params;
  const db = getDb();

  const rows = db
    .prepare(
      `
      SELECT
        s.id AS stock_id,
        s.holder_id,
        s.part_id,
        s.raw_name,
        s.qty,
        s.unit,
        s.condition,
        s.surplus_only,
        s.last_confirmed_at,
        s.source,
        s.human_confirmed,
        s.simulated AS stock_simulated,
        h.name AS holder_name,
        h.type AS holder_type,
        h.estate,
        h.lat,
        h.lng,
        h.trust_score,
        h.verified,
        h.avg_response_min,
        p.canonical_code,
        p.family,
        p.name AS part_name,
        p.specs_json
      FROM stock s
      JOIN holders h ON h.id = s.holder_id
      LEFT JOIN parts p ON p.id = s.part_id
    `
    )
    .all() as JoinedStockRow[];

  const catalog: EnrichedCandidate[] = rows.map((r) => {
    let specs: Record<string, string | number> = {};
    if (r.specs_json) {
      try {
        specs = JSON.parse(r.specs_json) as Record<string, string | number>;
      } catch {
        specs = {};
      }
    }
    return {
      id: r.stock_id,
      stockId: r.stock_id,
      holderId: r.holder_id,
      partId: r.part_id,
      name: r.holder_name,
      holderType: r.holder_type,
      estate: r.estate,
      lat: r.lat,
      lng: r.lng,
      trustScore: r.trust_score,
      verified: Boolean(r.verified),
      avgResponseMin: r.avg_response_min,
      qty: r.qty,
      unit: r.unit,
      condition: r.condition,
      surplusOnly: Boolean(r.surplus_only),
      lastConfirmedAt: r.last_confirmed_at,
      source: r.source,
      humanConfirmed: Boolean(r.human_confirmed),
      rawName: r.raw_name,
      canonicalCode: r.canonical_code,
      family: r.family ?? 'other',
      partName: r.part_name,
      specs,
      simulated: Boolean(r.stock_simulated),
    };
  });

  const matchResult = findMatches(q, catalog);
  const userLocation = { lat, lng };
  const userInsideMihan = haversineKm(userLocation, ESTATE_COORDS.MIHAN) <= 4;
  const nowMs = Date.now();

  const toSearchItems = (
    items: typeof matchResult.exact,
    shouldRank: boolean
  ): SearchResultItem[] => {
    if (!shouldRank) {
      return items.map((m) => ({
        stockId: m.candidate.stockId,
        holderId: m.candidate.holderId,
        holderName: m.candidate.name,
        holderType: m.candidate.holderType,
        estate: m.candidate.estate,
        lat: m.candidate.lat,
        lng: m.candidate.lng,
        verified: m.candidate.verified,
        trustScore: m.candidate.trustScore,
        avgResponseMin: m.candidate.avgResponseMin,
        contactPhone: 'Hidden until accepted',
        contactHidden: true,
        partId: m.candidate.partId,
        canonicalCode: m.candidate.canonicalCode,
        partName: m.candidate.partName,
        family: m.candidate.family,
        rawName: m.candidate.rawName,
        qty: m.candidate.qty,
        unit: m.candidate.unit,
        condition: m.candidate.condition,
        surplusOnly: m.candidate.surplusOnly,
        source: m.candidate.source,
        humanConfirmed: m.candidate.humanConfirmed,
        lastConfirmedAt: m.candidate.lastConfirmedAt,
        confirmedMinutesAgo: 0,
        freshnessStatus: 'amber',
        matchType: m.matchType,
        matchLabel: getMatchLabel(m.matchType, m.swapSafety),
        confidence: m.confidence,
        swapSafety: m.swapSafety,
        note: m.note,
        score: 0,
        distanceKm: 0,
        etaMin: 0,
        sezWarning: m.candidate.estate === 'MIHAN' && !userInsideMihan,
        reasons: [],
        simulated: m.candidate.simulated,
      }));
    }

    const metaByStock = new Map(items.map((m) => [m.candidate.stockId, m]));
    const ranked = rank(
      items.map((m) => m.candidate),
      userLocation,
      urgency,
      nowMs
    );

    return ranked.map((r) => {
      const m = metaByStock.get(r.item.stockId)!;
      const sezWarning = r.item.estate === 'MIHAN' && !userInsideMihan;
      const reasons = sezWarning
        ? [...r.reasons, 'MIHAN SEZ gate-exit clearance may add delay for non-SEZ delivery']
        : r.reasons;
      return {
        stockId: r.item.stockId,
        holderId: r.item.holderId,
        holderName: r.item.name,
        holderType: r.item.holderType,
        estate: r.item.estate,
        lat: r.item.lat,
        lng: r.item.lng,
        verified: r.item.verified,
        trustScore: r.item.trustScore,
        avgResponseMin: r.item.avgResponseMin,
        contactPhone: 'Hidden until accepted',
        contactHidden: true,
        partId: r.item.partId,
        canonicalCode: r.item.canonicalCode,
        partName: r.item.partName,
        family: r.item.family,
        rawName: r.item.rawName,
        qty: r.item.qty,
        unit: r.item.unit,
        condition: r.item.condition,
        surplusOnly: r.item.surplusOnly,
        source: r.item.source,
        humanConfirmed: r.item.humanConfirmed,
        lastConfirmedAt: r.item.lastConfirmedAt,
        confirmedMinutesAgo: r.confirmedMinutesAgo,
        freshnessStatus: getFreshnessStatus(r.confirmedMinutesAgo, r.item.humanConfirmed),
        matchType: m.matchType,
        matchLabel: getMatchLabel(m.matchType, m.swapSafety),
        confidence: m.confidence,
        swapSafety: m.swapSafety,
        note: m.note,
        score: r.score,
        scoreBreakdown: r.scoreBreakdown,
        distanceKm: r.distanceKm,
        etaMin: r.etaMin,
        sezWarning,
        reasons,
        simulated: r.item.simulated,
      };
    });
  };

  const exactRanked = toSearchItems(matchResult.exact, true);
  const equivalentsRanked = toSearchItems(matchResult.equivalents, true);
  const rescueRanked = toSearchItems(
    [...matchResult.exact, ...matchResult.equivalents],
    true
  );
  const similar = toSearchItems(matchResult.similar, false);

  return {
    query: q,
    normalizedQuery: matchResult.normalizedQuery,
    parsedBearing: matchResult.parsedBearing,
    strategy: matchResult.strategy,
    location: userLocation,
    urgency,
    rankingWeights: RANKING_CONFIG.weights[urgency],
    aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY),
    simulated: true,
    exact: exactRanked,
    equivalents: equivalentsRanked,
    rescueRanked,
    similar,
  };
}
