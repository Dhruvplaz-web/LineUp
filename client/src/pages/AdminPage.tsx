import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import { HOLDER_TYPE_LABELS, type ClusterRiskResponse, type ImpactResponse } from '../types';

interface AdminImpactExtended extends ImpactResponse {
  assumptions: ImpactResponse['assumptions'] & {
    deliveryIsSimulated?: boolean;
    hiddenStockDefinition?: string;
  };
  counts: ImpactResponse['counts'] & {
    pendingRequestsCount?: number;
    eligibleTargets?: number;
    closedByWinnerTargets?: number;
    statusBreakdown?: { open: number; accepted: number; expired: number; cancelled: number };
  };
  estateBreakdown?: Array<{
    estate: string;
    holders: number;
    stockRows: number;
    acceptedRescues: number;
  }>;
  metrics: ImpactResponse['metrics'] & {
    medianMinutesToFirstQuote?: number | null;
  };
}

interface AdminRiskExtended extends ClusterRiskResponse {
  atRisk: Array<ClusterRiskResponse['atRisk'][number] & { suggestedAction?: string }>;
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function HorizontalBarChart({
  title,
  unitLabel,
  badge,
  rows,
  emptyText,
}: {
  title: string;
  unitLabel: string;
  badge: string;
  rows: Array<{ label: string; value: number; color: string; hint?: string }>;
  emptyText: string;
}) {
  const maxVal = Math.max(0, ...rows.map((r) => r.value));
  const totalVal = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-bold text-text-primary">{title}</h3>
          <p className="text-xs text-text-muted">Units: {unitLabel}</p>
        </div>
        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-400/10 border border-amber-400/30 text-amber-200 shrink-0">
          {badge}
        </span>
      </div>

      {totalVal === 0 ? (
        <p className="text-xs text-text-muted py-6 text-center border border-dashed border-border rounded bg-surface">
          {emptyText}
        </p>
      ) : (
        <div
          className="space-y-2.5"
          role="img"
          aria-label={`${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`}
        >
          {rows.map((row) => {
            const pct = maxVal > 0 ? Math.max(row.value > 0 ? 4 : 0, (row.value / maxVal) * 100) : 0;
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-text-primary truncate">{row.label}</span>
                  <span className="font-mono font-semibold tabular-nums shrink-0 text-text-primary">
                    {row.value}
                    {row.hint ? (
                      <span className="text-text-muted font-sans font-normal"> · {row.hint}</span>
                    ) : null}
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 6"
                  className="w-full h-2.5 rounded overflow-hidden bg-surface"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width={pct} height="6" rx="2" fill={row.color} />
                </svg>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminPage() {
  const { apiFetch } = usePersona();
  const [impact, setImpact] = useState<AdminImpactExtended | null>(null);
  const [risk, setRisk] = useState<AdminRiskExtended | null>(null);
  const [costPerHour, setCostPerHour] = useState<number>(150000);
  const [baselineHours, setBaselineHours] = useState<number>(6);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingCost, setSavingCost] = useState(false);
  const [savingBaseline, setSavingBaseline] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function loadAll(signal?: AbortSignal) {
    setLoading(true);
    setError(null);
    try {
      const [impRes, riskRes] = await Promise.all([
        apiFetch('/api/impact', { signal }),
        apiFetch('/api/cluster-risk', { signal }),
      ]);
      if (!impRes.ok || !riskRes.ok) {
        throw new Error('Failed to load admin dashboard data.');
      }
      const impJson = (await impRes.json()) as AdminImpactExtended;
      const riskJson = (await riskRes.json()) as AdminRiskExtended;
      setImpact(impJson);
      setRisk(riskJson);
      setCostPerHour(impJson.assumptions.downtimeCostPerHour);
      setBaselineHours(impJson.assumptions.baselineExternalHours);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError((err as Error).message || 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, []);

  async function persistCostPerHour(nextValue: number) {
    setSavingCost(true);
    try {
      const res = await apiFetch('/api/settings/downtime-cost', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ downtimeCostPerHour: nextValue }),
      });
      if (!res.ok) throw new Error('Could not save downtime cost assumption');
      setStatusMessage(`Saved downtime cost assumption: ${formatInr(nextValue)}/hr.`);
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingCost(false);
    }
  }

  async function persistBaselineHours(nextHours: number) {
    setSavingBaseline(true);
    try {
      const res = await apiFetch('/api/settings/baseline-hours', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ baselineExternalHours: nextHours }),
      });
      if (!res.ok) throw new Error('Could not save baseline sourcing hours assumption');
      setStatusMessage(`Saved baseline assumption: ${nextHours} hr without PartRescue.`);
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingBaseline(false);
    }
  }

  async function handleResetDemo() {
    setResetBusy(true);
    setStatusMessage(null);
    setError(null);
    try {
      const res = await apiFetch('/api/demo/reset', { method: 'POST' });
      if (!res.ok) throw new Error(`Reset failed (HTTP ${res.status})`);
      const json = (await res.json()) as { holders: number; stock: number; requests: number };
      setConfirmReset(false);
      setStatusMessage(
        `Demo reset complete: ${json.holders} holders, ${json.stock} stock rows, ${json.requests} requests.`
      );
      await loadAll();
    } catch (err) {
      setError((err as Error).message || 'Could not reset demo data.');
    } finally {
      setResetBusy(false);
    }
  }

  const scaledHoursSaved = impact
    ? impact.assumptions.baselineExternalHours > 0
      ? Number(
          Math.max(
            0,
            impact.counts.acceptedRequests * baselineHours -
              (impact.counts.acceptedRequests * (impact.metrics.avgRequestToPartMin ?? 0)) / 60
          ).toFixed(1)
        )
      : 0
    : 0;
  const estimatedSaved = Math.round(scaledHoursSaved * costPerHour);

  const statusRows = impact?.counts.statusBreakdown
    ? [
        { label: 'Accepted', value: impact.counts.statusBreakdown.accepted, color: '#2CE89A' },
        { label: 'Open (pending)', value: impact.counts.statusBreakdown.open, color: '#F5B700' },
        { label: 'Expired (all declined)', value: impact.counts.statusBreakdown.expired, color: '#D92D2D' },
        { label: 'Cancelled', value: impact.counts.statusBreakdown.cancelled, color: '#8CA096' },
      ]
    : [];

  const estateRows = (impact?.estateBreakdown ?? []).map((e) => ({
    label: e.estate,
    value: e.stockRows,
    color: e.estate === 'Hingna' ? '#2CE89A' : '#19C37D',
    hint: `${e.holders} holders · ${e.acceptedRescues} rescues`,
  }));

  return (
    <div className="space-y-6">
      <div className="bg-surface-elevated border border-border rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="w-5 h-5 text-ink" aria-hidden="true" />
            <h1 className="font-display text-xl font-bold">Admin Impact & Cluster Risk</h1>
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-400/10 border border-amber-400/30 text-amber-200">
              Simulated data
            </span>
          </div>
          <p className="text-xs text-text-muted">
            Metrics update live from SQLite. All seed listings, ETAs, and savings are simulated estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-border bg-surface text-xs font-semibold hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-red-400/30 bg-red-500/10 text-red-200 text-xs font-semibold hover:bg-red-500/20 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset demo data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => void handleResetDemo()}
                className="min-h-[44px] px-3 rounded bg-danger text-white text-xs font-semibold cursor-pointer"
              >
                {resetBusy ? 'Resetting…' : 'Confirm reset'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-3 rounded border border-border text-xs font-semibold cursor-pointer hover:bg-white/10"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3 rounded border border-emerald-400/30 bg-emerald-400/10 text-emerald-200 text-xs font-medium"
        >
          {statusMessage}
        </div>
      )}

      {error && (
        <div className="p-4 rounded border border-red-400/30 bg-red-500/10 text-red-200 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && !impact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-surface-elevated border border-border" />
          ))}
        </div>
      )}

      {impact && (
        <>
          {/* Impact KPI Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Time to first quote (accepted)
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-ink">
                {impact.metrics.medianMinutesToFirstQuote !== null &&
                impact.metrics.medianMinutesToFirstQuote !== undefined
                  ? `${impact.metrics.medianMinutesToFirstQuote} min`
                  : impact.metrics.avgMinutesToFirstQuote !== null
                    ? `${impact.metrics.avgMinutesToFirstQuote} min`
                    : 'No data yet'}
              </p>
              <p className="text-xs text-text-muted tabular-nums">
                {impact.metrics.avgMinutesToFirstQuote !== null
                  ? `Median shown · Mean ${impact.metrics.avgMinutesToFirstQuote} min · ${impact.counts.pendingRequestsCount ?? 0} pending (excluded)`
                  : `Simulated data · ${impact.counts.pendingRequestsCount ?? 0} pending`}
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Request-to-part time
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.avgRequestToPartMin !== null
                  ? `${impact.metrics.avgRequestToPartMin} min`
                  : 'No data yet'}
              </p>
              <p className="text-xs text-text-muted">
                Estimated · Accept lag + simulated courier ETA
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Hidden-stock hit rate (proxy)
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.hiddenStockHitRatePct !== null
                  ? `${impact.metrics.hiddenStockHitRatePct}%`
                  : 'No data yet'}
              </p>
              <p className="text-xs text-text-muted">
                Simulated proxy · {impact.metrics.hiddenStockHits} of {impact.counts.acceptedRequests} rescues from non-dealers
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Holder response rate
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.holderResponseRatePct !== null
                  ? `${impact.metrics.holderResponseRatePct}%`
                  : 'No data yet'}
              </p>
              <p className="text-xs text-text-muted tabular-nums">
                {impact.counts.respondedTargets} of {impact.counts.eligibleTargets ?? impact.counts.totalTargets} eligible ({impact.counts.closedByWinnerTargets ?? 0} auto-closed excluded)
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Downtime hours saved (est.)
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-ink">
                {impact.counts.acceptedRequests > 0 ? `${scaledHoursSaved} hr` : 'No data yet'}
              </p>
              <p className="text-xs text-text-muted">
                Assumption: {baselineHours} hr baseline without PartRescue
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Idle stock used (simulated)
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.idleStockUsedCount}
              </p>
              <p className="text-xs text-text-muted tabular-nums">
                Accepted rescues ({impact.counts.totalRequests} total requests)
              </p>
            </div>
          </section>

          {/* Accessible SVG Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <HorizontalBarChart
              title="Request Outcomes"
              unitLabel="requests"
              badge="Simulated data"
              rows={statusRows}
              emptyText="No requests logged yet — run a search & ping holders to populate."
            />
            <HorizontalBarChart
              title="Network Stock by Estate"
              unitLabel="stock rows"
              badge="Simulated data"
              rows={estateRows}
              emptyText="No estate stock rows found."
            />
          </section>

          {/* Adjustable Assumptions Panel */}
          <section className="bg-surface-elevated border border-amber-400/30 rounded-lg p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-warn-edge shrink-0" aria-hidden="true" />
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-amber-400/10 text-amber-200 border border-amber-400/30">
                    Assumption · Estimated
                  </span>
                  <h2 className="font-display text-base font-bold">Estimated Downtime Value Saved</h2>
                </div>
                <p className="text-xs text-text-muted">
                  Vendor blogs cite wide MSME downtime ranges (~₹50,000 to &gt;₹5 lakh/hr); these are unverified vendor claims, not studies. Adjust both inputs below.
                </p>
              </div>
              <p className="font-mono text-3xl font-bold tabular-nums text-ink">
                {impact.counts.acceptedRequests > 0 ? formatInr(estimatedSaved) : 'No data yet'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm gap-2">
                  <label htmlFor="downtime-slider" className="font-semibold">
                    Downtime cost / hr (Assumption)
                  </label>
                  <span className="font-mono font-bold tabular-nums shrink-0 text-ink">
                    {formatInr(costPerHour)}
                  </span>
                </div>
                <input
                  id="downtime-slider"
                  type="range"
                  min={25000}
                  max={500000}
                  step={5000}
                  value={costPerHour}
                  aria-valuetext={`${formatInr(costPerHour)} per hour`}
                  onChange={(e) => setCostPerHour(Number(e.target.value))}
                  className="w-full min-h-[44px] accent-emerald-400 cursor-pointer"
                />
                <div className="flex items-center justify-between text-xs text-text-muted tabular-nums">
                  <span>₹25,000 / hr</span>
                  <button
                    type="button"
                    disabled={savingCost}
                    onClick={() => void persistCostPerHour(costPerHour)}
                    className="min-h-[44px] px-3 rounded bg-accent hover:bg-accent-hover text-[#04130C] font-semibold cursor-pointer"
                  >
                    {savingCost ? 'Saving…' : 'Save ₹/hr'}
                  </button>
                  <span>₹5,00,000 / hr</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm gap-2">
                  <label htmlFor="baseline-slider" className="font-semibold">
                    Baseline search time (Assumption)
                  </label>
                  <span className="font-mono font-bold tabular-nums shrink-0 text-ink">
                    {baselineHours} hr
                  </span>
                </div>
                <input
                  id="baseline-slider"
                  type="range"
                  min={1}
                  max={24}
                  step={0.5}
                  value={baselineHours}
                  aria-valuetext={`${baselineHours} hours`}
                  onChange={(e) => setBaselineHours(Number(e.target.value))}
                  className="w-full min-h-[44px] accent-emerald-400 cursor-pointer"
                />
                <div className="flex items-center justify-between text-xs text-text-muted tabular-nums">
                  <span>1 hr</span>
                  <button
                    type="button"
                    disabled={savingBaseline}
                    onClick={() => void persistBaselineHours(baselineHours)}
                    className="min-h-[44px] px-3 rounded bg-accent hover:bg-accent-hover text-[#04130C] font-semibold cursor-pointer"
                  >
                    {savingBaseline ? 'Saving…' : 'Save baseline'}
                  </button>
                  <span>24 hr</span>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Cluster Risk View */}
      {risk && (
        <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-warn-edge shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-bold">
                  Cluster Risk · Exact parts within {risk.radiusKm} km of Hingna
                </h2>
                <p className="text-xs text-text-muted">
                  Counts distinct holders per exact canonical code (equivalents are never merged silently).
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-amber-400/10 border border-amber-400/30 text-amber-200">
              Simulated data
            </span>
          </div>

          {risk.atRisk.length === 0 ? (
            <div className="p-5 rounded border border-dashed border-border bg-surface text-xs text-text-muted">
              No demanded single-source parts flagged yet. Place a request (e.g. for{' '}
              <code className="font-mono text-ink">6205 2rs bearing</code> or{' '}
              <code className="font-mono text-ink">5/2 solenoid valve 24V</code>) to see live exposure here.
            </div>
          ) : (
            <div className="space-y-2">
              {risk.atRisk.map((item) => (
                <div
                  key={item.partId}
                  className="p-4 rounded border border-amber-400/30 bg-amber-400/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-warn-edge shrink-0" aria-hidden="true" />
                      <span className="font-mono text-sm font-bold text-text-primary">{item.canonicalCode}</span>
                      <span className="text-xs font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/30">
                        {item.riskLevel} risk
                      </span>
                    </div>
                    <p className="text-xs text-amber-100">{item.name}</p>
                    {item.suggestedAction && (
                      <p className="text-xs font-medium text-amber-200">
                        Action: {item.suggestedAction}
                      </p>
                    )}
                    {item.nearbyHolders.length > 0 && (
                      <p className="text-xs text-amber-200/80">
                        Only holder within {risk.radiusKm} km: {item.nearbyHolders[0].holderName} (
                        {HOLDER_TYPE_LABELS[item.nearbyHolders[0].holderType]}, {item.nearbyHolders[0].distanceKm} km)
                      </p>
                    )}
                  </div>
                  <div className="text-xs font-semibold tabular-nums shrink-0 sm:text-right text-amber-100">
                    <div>{item.demandCount} request{item.demandCount === 1 ? '' : 's'}</div>
                    <div className="text-amber-200">
                      {item.holdersWithin10Km} distinct holder{item.holdersWithin10Km === 1 ? '' : 's'} ≤ 10 km
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {risk.unmetDemand && risk.unmetDemand.length > 0 && (
            <div className="pt-3 border-t border-border space-y-2">
              <p className="font-display text-xs font-semibold text-text-muted uppercase tracking-wider">
                Unmet demand (expired or unmatched requests — dealer stocking signal)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {risk.unmetDemand.map((item) => (
                  <div
                    key={item.partQuery}
                    className="p-3 rounded border border-red-400/30 bg-red-500/10 text-xs space-y-0.5"
                  >
                    <p className="font-semibold text-red-100 truncate">{item.partQuery}</p>
                    <p className="text-red-200 tabular-nums">
                      {item.requestCount} request{item.requestCount === 1 ? '' : 's'}
                      {item.expiredCount > 0 ? ` · ${item.expiredCount} expired` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {risk.singleSourceWatchlist.length > 0 && (
            <div className="pt-3 border-t border-border space-y-2">
              <p className="font-display text-xs font-semibold text-text-muted uppercase tracking-wider">
                Structural watchlist (0 or 1 distinct holder ≤ 10 km, no requests yet)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {risk.singleSourceWatchlist.map((item) => (
                  <div
                    key={item.partId}
                    className="p-3 rounded border border-border bg-surface text-xs space-y-0.5"
                  >
                    <p className="font-mono font-semibold text-ink">{item.canonicalCode}</p>
                    <p className="text-text-muted truncate">{item.name}</p>
                    <p className="text-text-muted tabular-nums">
                      {item.holdersWithin10Km} within 10 km · {item.totalNetworkHolders} total
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
