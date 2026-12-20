export type PersonaRole = 'engineer' | 'holder' | 'admin';
export type Estate = 'Hingna' | 'Butibori' | 'MIHAN' | 'Kalmeshwar';
export type Urgency = 'normal' | 'line_down';
export type HolderType = 'factory_store' | 'dealer' | 'repair_shop' | 'closed_unit';

export interface EstateOption {
  id: Estate;
  label: string;
  lat: number;
  lng: number;
}

export const ESTATE_OPTIONS: EstateOption[] = [
  { id: 'Hingna', label: 'MIDC Hingna', lat: 21.1, lng: 78.99 },
  { id: 'MIHAN', label: 'MIHAN', lat: 21.05, lng: 79.05 },
  { id: 'Butibori', label: 'MIDC Butibori', lat: 20.92, lng: 78.95 },
  { id: 'Kalmeshwar', label: 'MIDC Kalmeshwar', lat: 21.225, lng: 78.92 },
];

export const HOLDER_TYPE_LABELS: Record<HolderType, string> = {
  factory_store: 'Factory store',
  dealer: 'Dealer',
  repair_shop: 'Repair shop',
  closed_unit: 'Closed unit',
};

export interface PersonaOption {
  id: PersonaRole;
  label: string;
  subtitle: string;
  defaultPath: string;
}

export const PERSONA_OPTIONS: PersonaOption[] = [
  { id: 'engineer', label: 'Engineer', subtitle: 'Find urgent parts', defaultPath: '/' },
  { id: 'holder', label: 'Holder', subtitle: 'Manage surplus stock', defaultPath: '/holder' },
  { id: 'admin', label: 'Admin', subtitle: 'Impact & risk view', defaultPath: '/admin' },
];

export interface HealthResponse {
  status: string;
  service: string;
  persona: PersonaRole;
  aiEnabled: boolean;
  simulated: boolean;
  db: {
    path: string;
    holders: number;
    parts: number;
    stock: number;
  };
  timestamp: string;
}

export interface SwapCheck {
  label: string;
  detail: string;
}

export interface SwapSafety {
  safe: boolean | 'verify';
  checks: SwapCheck[];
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
  family: string;
  rawName: string;
  qty: number;
  unit: string;
  condition: 'new' | 'used' | 'refurbished';
  surplusOnly: boolean;
  source: 'manual' | 'csv' | 'register_photo';
  humanConfirmed?: boolean;
  lastConfirmedAt: string;
  confirmedMinutesAgo: number;
  freshnessStatus: 'green' | 'amber' | 'red';
  matchType: 'exact' | 'equivalent' | 'similar';
  matchLabel: 'Exact' | 'Safe equivalent' | 'Verify before swapping' | 'Reference only';
  confidence: number;
  swapSafety?: SwapSafety;
  note?: string;
  score: number;
  scoreBreakdown?: {
    distance: number;
    availability: number;
    trust: number;
    response: number;
    eta: number;
  };
  distanceKm: number;
  etaMin: number;
  sezWarning?: boolean;
  reasons: string[];
  simulated: boolean;
}

export interface SearchResponse {
  query: string;
  normalizedQuery: string;
  parsedBearing: {
    baseCode: string;
    canonicalCode: string;
    series: string;
    boreMm: number;
    odMm: number;
    widthMm: number;
    seal: string;
    clearance: string;
    sealSpecified: boolean;
  } | null;
  strategy: 'bearing_exact' | 'canonical_exact' | 'fuzzy';
  location: { lat: number; lng: number };
  urgency: Urgency;
  rankingWeights: {
    distance: number;
    availability: number;
    trust: number;
    response: number;
    eta: number;
  };
  aiEnabled: boolean;
  simulated: boolean;
  exact: SearchResultItem[];
  equivalents: SearchResultItem[];
  rescueRanked: SearchResultItem[];
  similar: SearchResultItem[];
}

export type RequestStatus = 'open' | 'accepted' | 'expired' | 'cancelled';
export type TargetStatus = 'pinged' | 'accepted' | 'declined' | 'no_response';
export type DispatchTerms = 'loan_48h' | 'direct_sale' | 'mutual_swap';

export const DISPATCH_TERMS_LABELS: Record<DispatchTerms, string> = {
  loan_48h: 'Emergency loan · 48-hr replacement',
  direct_sale: 'Direct emergency sale',
  mutual_swap: 'MIDC mutual-aid swap',
};

export interface HolderSummary {
  id: string;
  name: string;
  type: HolderType;
  estate: Estate;
  lat: number;
  lng: number;
  trustScore: number;
  verified: boolean;
  avgResponseMin: number;
  simulated: boolean;
}

export interface RequestTargetItem {
  id: string;
  holderId: string;
  holderName: string;
  holderType: HolderType;
  estate: Estate;
  trustScore: number;
  verified: boolean;
  avgResponseMin: number;
  stockId: string | null;
  rawName: string | null;
  canonicalCode: string | null;
  qty: number | null;
  unit: string | null;
  status: TargetStatus;
  respondedAt: string | null;
  etaMin: number | null;
  contactHidden: boolean;
  contactPhone: string;
}

export interface RequestResponse {
  id: string;
  engineerId: string;
  partQuery: string;
  matchedPartId: string | null;
  matchedCanonicalCode: string | null;
  urgency: Urgency;
  status: RequestStatus;
  createdAt: string;
  firstQuoteAt: string | null;
  acceptedHolderId: string | null;
  acceptedAt: string | null;
  deliveredAt: string | null;
  dispatchTerms: DispatchTerms | null;
  gatePassId: string | null;
  pickupCode: string | null;
  simulated: boolean;
  targets: RequestTargetItem[];
  acceptedHolder: RequestTargetItem | null;
}

export interface HolderInboxItem {
  targetId: string;
  requestId: string;
  holderId: string;
  stockId: string | null;
  targetStatus: TargetStatus;
  respondedAt: string | null;
  etaMin: number | null;
  partQuery: string;
  urgency: Urgency;
  requestStatus: RequestStatus;
  createdAt: string;
  firstQuoteAt: string | null;
  rawName: string | null;
  canonicalCode: string | null;
  qty: number | null;
  unit: string | null;
}

export interface StockItem {
  id: string;
  holderId: string;
  partId: string | null;
  rawName: string;
  qty: number;
  unit: string;
  condition: 'new' | 'used' | 'refurbished';
  surplusOnly: boolean;
  lastConfirmedAt: string;
  source: 'manual' | 'csv' | 'register_photo';
  humanConfirmed?: boolean;
  simulated: boolean;
  canonicalCode: string | null;
  partName: string | null;
  family: string;
}

export interface CsvPreviewRow {
  rowNumber: number;
  raw_name: string;
  qty: number;
  unit: string;
  condition: 'new' | 'used' | 'refurbished';
  normalized: string;
  part_id: string | null;
  canonicalCode: string | null;
  matchKind: 'exact' | 'fuzzy' | 'unmatched';
  confidence: number;
  warning: string | null;
  include: boolean;
}

export interface CsvPreviewResponse {
  previewOnly: boolean;
  columnsDetected: {
    name: string | null;
    qty: string | null;
    unit: string | null;
    condition: string | null;
  };
  rowCount: number;
  rows: CsvPreviewRow[];
}

export interface ImpactResponse {
  simulated: boolean;
  assumptions: {
    baselineExternalHours: number;
    downtimeCostPerHour: number;
    note: string;
  };
  counts: {
    totalRequests: number;
    acceptedRequests: number;
    totalTargets: number;
    respondedTargets: number;
    holdersActive: number;
    stockRows: number;
  };
  metrics: {
    avgMinutesToFirstQuote: number | null;
    avgRequestToPartMin: number | null;
    hiddenStockHitRatePct: number | null;
    holderResponseRatePct: number | null;
    downtimeHoursSaved: number;
    idleStockUsedCount: number;
    hiddenStockHits: number;
    estimatedValueSavedInr: number;
  };
}

export interface ClusterRiskItem {
  partId: string;
  canonicalCode: string;
  name: string;
  family: string;
  demandCount: number;
  holdersWithin10Km: number;
  nearbyHolders: Array<{
    holderId: string;
    holderName: string;
    holderType: HolderType;
    estate: Estate;
    distanceKm: number;
  }>;
  totalNetworkHolders: number;
  riskLevel: 'critical' | 'high' | 'low';
}

export interface ClusterRiskResponse {
  center: { lat: number; lng: number };
  radiusKm: number;
  simulated: boolean;
  atRisk: ClusterRiskItem[];
  singleSourceWatchlist: ClusterRiskItem[];
  unmetDemand?: Array<{
    partQuery: string;
    requestCount: number;
    expiredCount: number;
  }>;
}
