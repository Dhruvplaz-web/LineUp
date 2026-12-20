import type { Urgency } from '../types.js';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface RankableHolder {
  holderId: string;
  name: string;
  lat: number;
  lng: number;
  qty: number;
  lastConfirmedAt: string;
  trustScore: number; // 0..100
  avgResponseMin: number;
}

export interface ScoreBreakdown {
  distance: number;
  availability: number;
  trust: number;
  response: number;
  eta: number;
}

export interface RankedHolder<T extends RankableHolder = RankableHolder> {
  item: T;
  score: number; // 0..100
  distanceKm: number;
  etaMin: number;
  confirmedMinutesAgo: number;
  scoreBreakdown: ScoreBreakdown;
  reasons: string[];
}

/**
 * Single source of truth for ranking weights and simulated courier assumptions.
 * All weights within each urgency profile sum to 1.0.
 */
export const RANKING_CONFIG = {
  weights: {
    normal: {
      distance: 0.30,
      availability: 0.20,
      trust: 0.20,
      response: 0.15,
      eta: 0.15,
    },
    line_down: {
      distance: 0.25,
      availability: 0.20,
      trust: 0.10,
      response: 0.20,
      eta: 0.25,
    },
  },
  maxDistanceKm: 30,
  courierSpeedKmh: 28,        // Simulated local MIDC courier speed
  dispatchBufferMin: 6,       // Picking + gate-pass buffer
  freshnessHalfLifeHours: 12, // Exponential decay half-life for confirmation freshness
  maxResponseMin: 45,
  maxEtaMin: 90,
} as const;

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers.
 */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Estimates total ETA in minutes: simulated response + dispatch buffer + travel time.
 */
export function estimateEtaMin(distanceKm: number, avgResponseMin: number): number {
  const travelMin = (distanceKm / RANKING_CONFIG.courierSpeedKmh) * 60;
  return Math.max(5, Math.round(avgResponseMin + RANKING_CONFIG.dispatchBufferMin + travelMin));
}

export function formatConfirmedAgo(minutesAgo: number): string {
  if (minutesAgo < 1) return 'confirmed just now';
  if (minutesAgo < 60) return `confirmed ${Math.round(minutesAgo)} min ago`;
  const hours = minutesAgo / 60;
  if (hours < 24) return `confirmed ${Math.round(hours)} hr ago`;
  const days = Math.round(hours / 24);
  return `confirmed ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Ranks holder stock options using distance, availability/freshness, trust,
 * response speed, and simulated courier ETA. Pure and deterministic when nowMs is passed.
 */
export function rank<T extends RankableHolder>(
  holders: T[],
  userLocation: GeoPoint,
  urgency: Urgency = 'normal',
  nowMs: number = Date.now()
): RankedHolder<T>[] {
  const weights = RANKING_CONFIG.weights[urgency];

  const scored = holders.map((item) => {
    const distanceKm = Number(haversineKm(userLocation, { lat: item.lat, lng: item.lng }).toFixed(2));
    const confirmedTs = Date.parse(item.lastConfirmedAt);
    const confirmedMinutesAgo = Number.isFinite(confirmedTs)
      ? Math.max(0, (nowMs - confirmedTs) / 60_000)
      : RANKING_CONFIG.freshnessHalfLifeHours * 60 * 4;

    const etaMin = estimateEtaMin(distanceKm, item.avgResponseMin);

    // Component scores normalized to [0, 1]
    const distanceScore = clamp01(1 - distanceKm / RANKING_CONFIG.maxDistanceKm);
    const hoursOld = confirmedMinutesAgo / 60;
    const freshness = Math.pow(0.5, hoursOld / RANKING_CONFIG.freshnessHalfLifeHours);
    const availabilityScore = item.qty > 0 ? clamp01(0.35 + 0.65 * freshness) : 0;
    const trustScore = clamp01(item.trustScore / 100);
    const responseScore = clamp01(1 - item.avgResponseMin / RANKING_CONFIG.maxResponseMin);
    const etaScore = clamp01(1 - etaMin / RANKING_CONFIG.maxEtaMin);

    const weighted =
      distanceScore * weights.distance +
      availabilityScore * weights.availability +
      trustScore * weights.trust +
      responseScore * weights.response +
      etaScore * weights.eta;

    const score = Math.round(weighted * 1000) / 10; // 0..100 with 1 decimal

    const summaryLine = `${distanceKm.toFixed(1)} km, ${formatConfirmedAgo(confirmedMinutesAgo)}, responds in ~${Math.round(item.avgResponseMin)} min`;
    const reasons = [
      summaryLine,
      `Estimated ETA ~${etaMin} min (simulated courier)`,
      item.qty > 0 ? `${item.qty} in stock` : 'Out of stock',
    ];

    return {
      item,
      score,
      distanceKm,
      etaMin,
      confirmedMinutesAgo: Math.round(confirmedMinutesAgo),
      scoreBreakdown: {
        distance: Number(distanceScore.toFixed(3)),
        availability: Number(availabilityScore.toFixed(3)),
        trust: Number(trustScore.toFixed(3)),
        response: Number(responseScore.toFixed(3)),
        eta: Number(etaScore.toFixed(3)),
      },
      reasons,
    };
  });

  scored.sort((a, b) => {
    // In-stock options always rank above zero-qty items
    const aHasStock = a.item.qty > 0 ? 1 : 0;
    const bHasStock = b.item.qty > 0 ? 1 : 0;
    if (bHasStock !== aHasStock) return bHasStock - aHasStock;
    if (b.score !== a.score) return b.score - a.score;
    return a.distanceKm - b.distanceKm;
  });

  return scored;
}
