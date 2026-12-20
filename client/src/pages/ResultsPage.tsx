import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import {
  ESTATE_OPTIONS,
  HOLDER_TYPE_LABELS,
  type Estate,
  type SearchResponse,
  type SearchResultItem,
  type Urgency,
} from '../types';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ResultsMap } from '../components/ResultsMap';

function formatConfirmedText(minutesAgo: number): string {
  if (minutesAgo < 1) return 'confirmed just now';
  if (minutesAgo < 60) return `confirmed ${minutesAgo} min ago`;
  const hours = Math.round(minutesAgo / 60);
  if (hours < 24) return `confirmed ${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `confirmed ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      const mq = window.matchMedia('(min-width: 1024px)');
      mq.addEventListener('change', onStoreChange);
      return () => mq.removeEventListener('change', onStoreChange);
    },
    () => window.matchMedia('(min-width: 1024px)').matches,
    () => true
  );
}

function getCardAccent(item: SearchResultItem): { borderLeft: string; plateBg: string } {
  if (item.matchType === 'exact') {
    return { borderLeft: 'border-l-success', plateBg: 'bg-success text-[#04130C]' };
  }
  if (item.swapSafety?.safe === true) {
    return { borderLeft: 'border-l-sky-400', plateBg: 'bg-sky-400 text-[#04130C]' };
  }
  return { borderLeft: 'border-l-warn-edge', plateBg: 'bg-warn-edge text-[#04130C]' };
}

function FreshnessBadge({ item }: { item: SearchResultItem }) {
  const styles =
    item.freshnessStatus === 'green'
      ? 'bg-emerald-400/10 text-emerald-200 border-emerald-400/30'
      : item.freshnessStatus === 'red'
        ? 'bg-red-500/10 text-red-200 border-red-400/30'
        : 'bg-amber-400/10 text-amber-200 border-amber-400/30';
  const dot =
    item.freshnessStatus === 'green'
      ? 'bg-success'
      : item.freshnessStatus === 'red'
        ? 'bg-danger'
        : 'bg-warn-edge';
  const label =
    item.freshnessStatus === 'green'
      ? formatConfirmedText(item.confirmedMinutesAgo)
      : item.freshnessStatus === 'red'
        ? `Stale · ${formatConfirmedText(item.confirmedMinutesAgo)}`
        : `${item.humanConfirmed === false ? 'Unverified import · ' : ''}${formatConfirmedText(item.confirmedMinutesAgo)}`;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-medium ${styles}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function MatchBadge({ item }: { item: SearchResultItem }) {
  if (item.matchType === 'exact') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold bg-emerald-400/10 text-emerald-200 border border-emerald-400/30 shrink-0">
        <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Exact · Drop-in
      </span>
    );
  }
  if (item.swapSafety?.safe === true) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold bg-sky-400/10 text-sky-200 border border-sky-400/30 shrink-0">
        <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" aria-hidden="true" />
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        Safe equivalent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold bg-amber-400/10 text-amber-200 border border-amber-400/30 shrink-0">
      <span className="w-2 h-2 rounded-full bg-warn-edge shrink-0" aria-hidden="true" />
      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
      Verify before swapping
    </span>
  );
}

export function ResultsPage() {
  const { apiFetch } = usePersona();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const estateId = (searchParams.get('estate') as Estate) || 'Hingna';
  const estateObj = ESTATE_OPTIONS.find((e) => e.id === estateId) ?? ESTATE_OPTIONS[0];
  const lat = Number(searchParams.get('lat') ?? estateObj.lat);
  const lng = Number(searchParams.get('lng') ?? estateObj.lng);
  const urgency: Urgency =
    searchParams.get('urgency') === 'line_down' ? 'line_down' : 'normal';

  const [draftQuery, setDraftQuery] = useState(q);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedStockId, setSelectedStockId] = useState<string | null>(null);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [explainByStock, setExplainByStock] = useState<
    Record<string, { loading: boolean; text?: string; error?: string }>
  >({});
  const [openMathByStock, setOpenMathByStock] = useState<Record<string, boolean>>({});
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const isDesktop = useIsDesktop();
  const showMap = isDesktop || mobileView === 'map';

  useEffect(() => {
    setDraftQuery(q);
  }, [q]);

  const queryString = useMemo(() => {
    if (!q.trim()) return '';
    return new URLSearchParams({
      q: q.trim(),
      lat: String(Number.isFinite(lat) ? lat : estateObj.lat),
      lng: String(Number.isFinite(lng) ? lng : estateObj.lng),
      urgency,
    }).toString();
  }, [q, lat, lng, urgency, estateObj.lat, estateObj.lng]);

  async function runSearch(signal?: AbortSignal) {
    if (!queryString) return;
    setLoading(true);
    setError(null);
    setRequestError(null);
    try {
      const res = await apiFetch(`/api/search?${queryString}`, { signal });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Search failed (HTTP ${res.status})`);
      }
      const json = (await res.json()) as SearchResponse;
      setData(json);
      setSelectedStockId(json.rescueRanked[0]?.stockId ?? null);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError((err as Error).message || 'Could not load search results.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void runSearch(controller.signal);
    return () => controller.abort();
  }, [queryString]);

  function handleRefineSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draftQuery.trim()) return;
    const next = new URLSearchParams(searchParams);
    next.set('q', draftQuery.trim());
    next.set('estate', estateObj.id);
    next.set('lat', String(estateObj.lat));
    next.set('lng', String(estateObj.lng));
    next.set('urgency', urgency);
    setSearchParams(next);
  }

  function toggleUrgency() {
    const next = new URLSearchParams(searchParams);
    next.set('urgency', urgency === 'line_down' ? 'normal' : 'line_down');
    setSearchParams(next);
  }

  async function handleSendRequest() {
    if (!data || sendingRequest) return;
    setSendingRequest(true);
    setRequestError(null);
    try {
      const res = await apiFetch('/api/requests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          query: data.query,
          urgency,
          lat: data.location.lat,
          lng: data.location.lng,
        }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        throw new Error(json.error ?? `Failed to send request (HTTP ${res.status})`);
      }
      navigate(`/request/${json.id}`);
    } catch (err) {
      setRequestError((err as Error).message || 'Could not send request.');
      setSendingRequest(false);
    }
  }

  async function handleExplain(item: SearchResultItem) {
    if (!data) return;
    setExplainByStock((prev) => ({ ...prev, [item.stockId]: { loading: true } }));
    try {
      const res = await apiFetch('/api/explain', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          query: data.query,
          candidateCode: item.canonicalCode ?? item.rawName,
          matchType: item.matchType,
          swapChecks: item.swapSafety?.checks ?? [],
        }),
      });
      const json = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? 'Explanation unavailable');
      }
      setExplainByStock((prev) => ({
        ...prev,
        [item.stockId]: { loading: false, text: json.explanation },
      }));
    } catch (err) {
      setExplainByStock((prev) => ({
        ...prev,
        [item.stockId]: { loading: false, error: (err as Error).message },
      }));
    }
  }

  if (!q.trim()) {
    return (
      <div className="bg-surface-elevated border border-border rounded-lg p-8 text-center space-y-4">
        <Search className="w-8 h-8 mx-auto text-text-muted" aria-hidden="true" />
        <div className="space-y-1">
          <h1 className="font-display text-lg font-bold">No part searched yet</h1>
          <p className="text-sm text-text-muted">Enter a part name or number to check nearby stock.</p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded bg-ink text-[#04130C] text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Go to search
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      {/* Top refine bar */}
      <div className="bg-surface-elevated border border-border rounded-lg p-4 space-y-3">
        <form onSubmit={handleRefineSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-ink absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              aria-label="Part search query"
              className="w-full min-h-[44px] pl-9 pr-3 rounded border border-border bg-surface text-sm text-text-primary"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleUrgency}
              className={`min-h-[44px] px-3 rounded border text-xs font-bold cursor-pointer transition-colors ${
                urgency === 'line_down'
                  ? 'bg-danger/20 border-danger text-red-200'
                  : 'bg-surface border-border text-text-muted hover:text-text-primary'
              }`}
            >
              {urgency === 'line_down' ? 'LINE DOWN' : 'Normal'}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded bg-ink hover:bg-accent-hover text-[#04130C] text-sm font-semibold cursor-pointer transition-colors"
            >
              Search
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 font-medium text-text-primary">
              <MapPin className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
              {estateObj.label}
            </span>
            {data && (
              <>
                <span>·</span>
                <span>
                  Normalized:{' '}
                  <code className="font-mono text-ink px-1 py-0.5 rounded bg-surface border border-border">
                    {data.normalizedQuery}
                  </code>
                </span>
                {data.parsedBearing && (
                  <span className="tabular-nums">
                    ({data.parsedBearing.boreMm}×{data.parsedBearing.odMm}×{data.parsedBearing.widthMm} mm)
                  </span>
                )}
              </>
            )}
          </div>
          <span className="px-2 py-0.5 rounded bg-amber-400/10 border border-amber-400/30 text-amber-200 font-medium">
            Simulated data · Phones hidden until accepted
          </span>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-pulse" aria-busy="true">
          <div className="lg:col-span-7 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-36 rounded-lg bg-surface-elevated border border-border" />
            ))}
          </div>
          <div className="lg:col-span-5 h-[320px] lg:h-[560px] rounded-lg bg-surface-elevated border border-border" />
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="p-6 rounded-lg border border-red-400/30 bg-red-500/10 text-red-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2 min-w-0">
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => void runSearch()}
              className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold underline cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry search
            </button>
          </div>
        </div>
      )}

      {/* Results split view */}
      {!loading && !error && data && (
        <>
          {data.rescueRanked.length === 0 ? (
            <div className="bg-surface-elevated border border-border rounded-lg p-8 text-center space-y-3">
              <Search className="w-8 h-8 mx-auto text-text-muted" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">No exact or equivalent stock found</h2>
              <p className="text-sm text-text-muted max-w-md mx-auto">
                Try a shorter part number (like <code className="font-mono text-ink">6205</code> or{' '}
                <code className="font-mono text-ink">A42</code>) or remove brand names.
              </p>
              <Link
                to="/"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded bg-ink text-[#04130C] text-sm font-semibold"
              >
                Try another search
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Mobile List/Map toggle */}
              <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-elevated border border-border">
                {(['list', 'map'] as const).map((view) => (
                  <button
                    key={view}
                    type="button"
                    aria-pressed={mobileView === view}
                    onClick={() => setMobileView(view)}
                    className={`min-h-[44px] rounded text-sm font-semibold capitalize cursor-pointer transition-colors ${
                      mobileView === view
                        ? 'bg-ink text-[#04130C]'
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    {view === 'list' ? `List (${data.rescueRanked.length})` : 'Map'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left list */}
                <div className={`lg:col-span-7 space-y-4 min-w-0 ${mobileView === 'map' ? 'hidden lg:block' : ''}`}>
                  <div className="bg-surface-elevated border border-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold">
                        {data.rescueRanked.length} rescue{' '}
                        {data.rescueRanked.length === 1 ? 'option' : 'options'} found
                      </p>
                      <p className="text-xs text-text-muted">
                        {data.exact.length} exact · {data.equivalents.length} equivalent · Ranked for{' '}
                        {urgency === 'line_down' ? 'line-down urgency' : 'normal priority'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={sendingRequest}
                      onClick={() => void handleSendRequest()}
                      className="hidden sm:inline-flex min-h-[48px] px-4 rounded bg-accent hover:bg-accent-hover disabled:opacity-60 text-[#04130C] text-sm font-semibold items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      {sendingRequest
                        ? 'Sending…'
                        : urgency === 'line_down'
                          ? 'Send urgent request to top 3'
                          : 'Send request to top holder'}
                    </button>
                  </div>

                  {requestError && (
                    <div
                      role="alert"
                      className="p-3 rounded border border-red-400/30 bg-red-500/10 text-red-200 text-xs font-medium"
                    >
                      {requestError}
                    </div>
                  )}

                  {/* Escalation ladder summary */}
                  <div className="bg-surface-elevated border border-border rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {(() => {
                      const exactNear = data.exact.filter((i) => i.distanceKm <= 5 && i.qty > 0).length;
                      const eqCount = data.equivalents.filter((i) => i.qty > 0).length;
                      const outerOrClosed = data.rescueRanked.filter(
                        (i) => (i.distanceKm > 5 || i.holderType === 'closed_unit') && i.qty > 0
                      ).length;
                      const repairCount = data.rescueRanked.filter(
                        (i) => i.holderType === 'repair_shop' && i.qty > 0
                      ).length;
                      const steps = [
                        { label: '1. Exact ≤ 5 km', count: exactNear },
                        { label: '2. Equivalent (verify)', count: eqCount },
                        { label: '3. Outer / Closed unit', count: outerOrClosed },
                        { label: '4. Repair shop', count: repairCount },
                      ];
                      return steps.map((s) => (
                        <div
                          key={s.label}
                          className={`px-2.5 py-2 rounded border ${
                            s.count > 0
                              ? 'bg-emerald-400/10 border-emerald-400/30 text-emerald-200'
                              : 'bg-surface border-border text-text-muted'
                          }`}
                        >
                          <p className="font-semibold truncate">{s.label}</p>
                          <p className="tabular-nums text-[11px]">
                            {s.count > 0 ? `${s.count} option${s.count === 1 ? '' : 's'}` : 'None found'}
                          </p>
                        </div>
                      ));
                    })()}
                  </div>

                  <div className="space-y-3">
                    {data.rescueRanked.map((item, idx) => {
                      const isSelected = item.stockId === selectedStockId;
                      const explainState = explainByStock[item.stockId];
                      const accent = getCardAccent(item);
                      return (
                        <article
                          key={item.stockId}
                          onClick={() => setSelectedStockId(item.stockId)}
                          className={`bg-surface-elevated rounded-lg border border-l-4 ${accent.borderLeft} p-4 space-y-3 transition-colors cursor-pointer ${
                            isSelected ? 'border-ink ring-1 ring-ink' : 'border-border hover:border-ink/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${accent.plateBg}`}
                              >
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <h3 className="font-display text-base font-bold truncate">{item.holderName}</h3>
                                <p className="text-xs text-text-muted">
                                  {HOLDER_TYPE_LABELS[item.holderType]} · {item.estate} ·{' '}
                                  {item.verified ? 'Verified' : 'Unverified'} · Trust{' '}
                                  <span className="font-semibold text-text-primary tabular-nums">
                                    {item.trustScore}/100
                                  </span>
                                </p>
                              </div>
                            </div>
                            <MatchBadge item={item} />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
                            <span className="font-bold">{item.distanceKm.toFixed(1)} km</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-ink">
                              <Clock className="w-4 h-4" aria-hidden="true" />
                              ETA ~{item.etaMin} min
                            </span>
                            <span className="font-medium">
                              Qty: {item.qty} {item.unit}
                            </span>
                            <FreshnessBadge item={item} />
                            {item.sezWarning && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-red-400/30 bg-red-500/10 text-red-200 text-xs font-semibold">
                                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                SEZ gate exit
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-text-muted flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-ink px-1.5 py-0.5 rounded bg-surface border border-border">
                              {item.canonicalCode ?? item.rawName}
                            </span>
                            <span className="truncate">Listed as: &ldquo;{item.rawName}&rdquo;</span>
                          </div>

                          {/* Ranking reasons */}
                          <p className="text-xs text-text-muted bg-surface rounded px-3 py-2 border border-border">
                            {item.reasons[0]}
                          </p>

                          {/* Swap-safety card for equivalents */}
                          {item.matchType === 'equivalent' && item.swapSafety && item.swapSafety.checks.length > 0 && (
                            <div className="p-3 rounded border border-amber-400/30 bg-amber-400/10 space-y-2 animate-reveal-expand">
                              <p className="text-xs font-bold uppercase tracking-wide text-amber-200 flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                Swap-safety checks — verify before fitting
                              </p>
                              <ul className="space-y-1.5">
                                {item.swapSafety.checks.map((check) => (
                                  <li key={check.label} className="text-xs text-amber-100">
                                    <strong className="font-semibold text-amber-200">{check.label}:</strong>{' '}
                                    {check.detail}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-text-muted">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              {item.contactPhone}
                            </span>

                            <div className="flex items-center gap-2">
                              {item.scoreBreakdown ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMathByStock((prev) => ({
                                      ...prev,
                                      [item.stockId]: !prev[item.stockId],
                                    }));
                                  }}
                                  aria-expanded={Boolean(openMathByStock[item.stockId])}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] rounded border border-border bg-surface text-text-primary font-semibold hover:bg-white/10 cursor-pointer tabular-nums"
                                >
                                  Score {item.score} · math
                                </button>
                              ) : (
                                <span className="tabular-nums">Score {item.score}</span>
                              )}
                              {data.aiEnabled && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleExplain(item);
                                  }}
                                  disabled={explainState?.loading}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] rounded border border-border bg-surface text-text-primary font-semibold hover:bg-white/10 cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
                                  {explainState?.loading ? 'Explaining…' : 'Explain'}
                                </button>
                              )}
                            </div>
                          </div>

                          {openMathByStock[item.stockId] && item.scoreBreakdown && (
                            <div className="p-3 rounded border border-border bg-surface text-xs space-y-2 tabular-nums animate-reveal-expand">
                              <p className="font-semibold text-text-primary">
                                Deterministic score breakdown ({urgency === 'line_down' ? 'LINE DOWN weights' : 'normal weights'})
                              </p>
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                {(['distance', 'availability', 'trust', 'response', 'eta'] as const).map((key) => (
                                  <div key={key} className="p-2 rounded bg-surface-elevated border border-border">
                                    <p className="uppercase text-[10px] font-semibold text-text-muted">{key}</p>
                                    <p className="font-mono font-bold text-ink">
                                      {(item.scoreBreakdown![key] * 100).toFixed(0)}%
                                    </p>
                                    <p className="text-[10px] text-text-muted">
                                      wt {Math.round(data.rankingWeights[key] * 100)}%
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {explainState?.text && (
                            <p className="text-xs bg-surface border border-border rounded p-2.5 text-text-primary">
                              {explainState.text}
                            </p>
                          )}
                          {explainState?.error && (
                            <p className="text-xs text-red-200">{explainState.error}</p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>

                {/* Right Leaflet map */}
                {showMap && (
                  <div className="lg:col-span-5 lg:sticky lg:top-20">
                    <ErrorBoundary
                      key={`${isDesktop ? 'lg' : mobileView}-${data.query}`}
                      fallbackTitle="Map could not be loaded"
                    >
                      <ResultsMap
                        center={data.location}
                        estateLabel={estateObj.label}
                        items={data.rescueRanked}
                        selectedStockId={selectedStockId}
                        onSelect={setSelectedStockId}
                      />
                    </ErrorBoundary>
                  </div>
                )}
              </div>

              {/* Fixed mobile bottom send bar above mobile nav */}
              <div className="sm:hidden fixed bottom-14 left-0 right-0 z-20 p-3 bg-surface-elevated/95 backdrop-blur border-t border-border">
                <button
                  type="button"
                  disabled={sendingRequest}
                  onClick={() => void handleSendRequest()}
                  className="w-full min-h-[48px] px-4 rounded bg-accent hover:bg-accent-hover disabled:opacity-60 text-[#04130C] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  {sendingRequest
                    ? 'Sending…'
                    : urgency === 'line_down'
                      ? 'Send urgent request to top 3'
                      : 'Send request to top holder'}
                </button>
              </div>
            </div>
          )}

          {/* Reference-only similar items (NEVER ranked as a rescue) */}
          {data.similar.length > 0 && (
            <section className="bg-surface-elevated border border-border rounded-lg p-4 space-y-3 mt-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-200 border border-red-400/30">
                    <span className="w-2 h-2 rounded-full bg-danger shrink-0" aria-hidden="true" />
                    Not compatible
                  </span>
                  <h2 className="font-display text-sm font-bold text-text-primary">
                    Similar sizes — reference only
                  </h2>
                </div>
                <p className="text-xs text-text-muted mt-1">
                  Different dimensions or specs (RED fitment). Never ranked as rescue options.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {data.similar.map((s) => (
                  <div
                    key={s.stockId}
                    className="p-3 rounded border border-border bg-surface text-xs space-y-1 min-w-0"
                  >
                    <p className="font-mono font-semibold text-text-primary truncate">
                      {s.canonicalCode ?? s.rawName}
                    </p>
                    <p className="text-text-muted truncate">{s.holderName}</p>
                    <p className="text-text-muted truncate">
                      {s.qty} {s.unit} · {s.estate} · Not a match
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
