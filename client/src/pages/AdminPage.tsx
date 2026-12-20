import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import {
  HOLDER_TYPE_LABELS,
  type ClusterRiskItem,
  type ClusterRiskResponse,
  type ImpactResponse,
} from '../types';

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function HolderCountBadge({ count, radiusKm }: { count: number; radiusKm: number }) {
  if (count === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-red-500/10 text-red-200 border border-red-400/30 shrink-0 tabular-nums">
        <AlertCircle className="w-3.5 h-3.5 text-danger shrink-0" aria-hidden="true" />
        0 holders within {radiusKm} km
      </span>
    );
  }
  if (count === 1) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-amber-400/10 text-amber-200 border border-amber-400/30 shrink-0 tabular-nums">
        <AlertTriangle className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
        1 holder within {radiusKm} km
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-400/10 text-emerald-200 border border-emerald-400/30 shrink-0 tabular-nums">
      <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
      {count} holders within {radiusKm} km
    </span>
  );
}

function ClusterRiskPartCard({
  item,
  radiusKm,
  showDemand,
}: {
  item: ClusterRiskItem;
  radiusKm: number;
  showDemand: boolean;
}) {
  return (
    <div className="p-4 rounded-lg border border-border bg-surface space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-surface-elevated border border-border text-text-primary">
            {item.canonicalCode}
          </span>
          <span className="text-sm font-semibold text-text-primary">{item.name}</span>
        </div>
        <HolderCountBadge count={item.holdersWithin10Km} radiusKm={radiusKm} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <div className="min-w-0">
          {item.nearbyHolders.length > 0 ? (
            <span>
              Nearby: {item.nearbyHolders[0].holderName} (
              {HOLDER_TYPE_LABELS[item.nearbyHolders[0].holderType]},{' '}
              {item.nearbyHolders[0].distanceKm} km)
            </span>
          ) : (
            <span>No holder in stock within {radiusKm} km</span>
          )}
        </div>
        <div className="tabular-nums font-medium shrink-0">
          {showDemand ? `${item.demandCount} requests · ` : ''}
          {item.totalNetworkHolders} total in network
        </div>
      </div>
    </div>
  );
}

export function AdminPage() {
  const { apiFetch } = usePersona();
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [risk, setRisk] = useState<ClusterRiskResponse | null>(null);
  const [costPerHour, setCostPerHour] = useState<number>(150000);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingCost, setSavingCost] = useState(false);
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
      const impJson = (await impRes.json()) as ImpactResponse;
      const riskJson = (await riskRes.json()) as ClusterRiskResponse;
      setImpact(impJson);
      setRisk(riskJson);
      setCostPerHour(impJson.assumptions.downtimeCostPerHour);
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
      if (!res.ok) throw new Error('Could not save assumption');
      setStatusMessage(`Saved downtime cost assumption: ${formatInr(nextValue)}/hr.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingCost(false);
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

  const estimatedSaved = impact
    ? Math.round(impact.metrics.downtimeHoursSaved * costPerHour)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <header className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <BarChart3 className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
              <h1 className="font-display text-xl sm:text-2xl font-bold">
                Admin Impact &amp; Cluster Risk
              </h1>
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-400/10 border border-amber-400/30 text-amber-200">
                Simulated data
              </span>
            </div>
            <p className="text-xs text-text-muted">
              Live rescue performance and single-source vulnerability across MIDC Hingna.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded border border-border bg-surface text-xs font-semibold hover:bg-white/10 cursor-pointer transition-colors motion-reduce:transition-none"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Refresh
            </button>

            {!confirmReset && (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded border border-amber-400/30 bg-amber-400/10 text-amber-200 text-xs font-semibold hover:bg-amber-400/10 cursor-pointer transition-colors motion-reduce:transition-none"
              >
                <RotateCcw className="w-4 h-4 text-accent" aria-hidden="true" />
                Reset demo data
              </button>
            )}
          </div>
        </div>

        {/* In-page reset confirmation */}
        {confirmReset && (
          <div
            role="region"
            aria-label="Confirm demo reset"
            className="p-4 rounded-lg border-2 border-accent bg-amber-400/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="font-display text-sm font-bold text-amber-200">
                Reset demo data to initial seed state?
              </p>
              <p className="text-xs text-amber-200">
                This clears requests created during this session and restores the baseline stock and holders.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => void handleResetDemo()}
                className="min-h-[44px] px-4 rounded bg-accent hover:bg-accent-hover disabled:opacity-50 text-[#04130C] text-xs font-semibold cursor-pointer transition-colors motion-reduce:transition-none"
              >
                {resetBusy ? 'Resetting…' : 'Confirm reset'}
              </button>
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-4 rounded border border-border bg-surface-elevated text-text-primary text-xs font-semibold hover:bg-surface cursor-pointer transition-colors motion-reduce:transition-none"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </header>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 text-emerald-200 text-xs font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-lg border border-border bg-surface-elevated text-text-primary text-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded bg-accent hover:bg-accent-hover text-[#04130C] text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading && !impact && (
        <div
          aria-busy="true"
          aria-label="Loading admin metrics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 motion-safe:animate-pulse"
        >
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 rounded-lg bg-surface-elevated border border-border" />
          ))}
        </div>
      )}

      {impact && (
        <>
          {/* 6 KPI Cards */}
          <section aria-label="Key impact metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1.5">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Minutes to first quote
              </p>
              <p className="font-display text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.avgMinutesToFirstQuote !== null
                  ? `${impact.metrics.avgMinutesToFirstQuote} min`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted">Average across quoted requests</p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1.5">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Request-to-part time
              </p>
              <p className="font-display text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.avgRequestToPartMin !== null
                  ? `${impact.metrics.avgRequestToPartMin} min`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted">Accept lag + simulated courier ETA</p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1.5">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Hidden-stock hit rate
              </p>
              <p className="font-display text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.hiddenStockHitRatePct !== null
                  ? `${impact.metrics.hiddenStockHitRatePct}%`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted tabular-nums">
                {impact.metrics.hiddenStockHits} of {impact.counts.acceptedRequests} rescues from non-dealers
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1.5">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Holder response rate
              </p>
              <p className="font-display text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.holderResponseRatePct !== null
                  ? `${impact.metrics.holderResponseRatePct}%`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted tabular-nums">
                {impact.counts.respondedTargets} of {impact.counts.totalTargets} pinged holders replied
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1.5">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Downtime hours saved
              </p>
              <p className="font-display text-3xl font-bold tabular-nums text-text-primary">
                {impact.metrics.downtimeHoursSaved} hr
              </p>
              <p className="text-xs text-text-muted">
                vs {impact.assumptions.baselineExternalHours} hr external sourcing baseline
              </p>
            </div>

            <div className="bg-surface-elevated border-2 border-success/50 rounded-lg p-5 space-y-1.5">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Rupees saved
              </p>
              <p className="font-display text-3xl font-bold tabular-nums text-success">
                {formatInr(estimatedSaved)}
              </p>
              <p className="text-xs text-text-muted tabular-nums">
                At {formatInr(costPerHour)}/hr · {impact.metrics.idleStockUsedCount} rescues (Simulated data)
              </p>
            </div>
          </section>

          {/* Adjustable Rupees-per-hour Assumption Slider */}
          <section className="bg-surface-elevated border border-amber-400/30 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold">
                    Estimated Downtime Value Saved
                  </h2>
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-amber-400/10 text-amber-200 border border-amber-400/30">
                    Assumption
                  </span>
                </div>
                <p className="text-xs text-text-muted">
                  Adjust factory line downtime cost per hour to update rupees saved live.{' '}
                  {impact.assumptions.note}
                </p>
              </div>
              <p className="font-display text-3xl font-bold tabular-nums text-accent">
                {formatInr(estimatedSaved)}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <label htmlFor="downtime-slider" className="font-semibold text-text-primary">
                  Factory downtime cost per hour (₹/hr)
                </label>
                <span className="font-mono font-bold tabular-nums text-text-primary">
                  {formatInr(costPerHour)} / hr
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
                onMouseUp={(e) =>
                  void persistCostPerHour(Number((e.target as HTMLInputElement).value))
                }
                onTouchEnd={(e) =>
                  void persistCostPerHour(Number((e.target as HTMLInputElement).value))
                }
                onKeyUp={(e) => {
                  if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
                    void persistCostPerHour(Number((e.target as HTMLInputElement).value));
                  }
                }}
                className="w-full min-h-[44px] accent-amber-600 cursor-pointer"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted tabular-nums">
                <span>₹{(25000).toLocaleString('en-IN')} / hr</span>
                <button
                  type="button"
                  disabled={savingCost}
                  onClick={() => void persistCostPerHour(costPerHour)}
                  className="inline-flex items-center justify-center min-h-[44px] px-4 rounded bg-accent hover:bg-accent-hover disabled:opacity-50 text-[#04130C] font-semibold cursor-pointer transition-colors motion-reduce:transition-none"
                >
                  {savingCost ? 'Saving…' : 'Save assumption'}
                </button>
                <span>₹{(500000).toLocaleString('en-IN')} / hr</span>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Cluster Risk View */}
      {risk && (
        <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <h2 className="font-display text-base font-bold">
                  Cluster Risk · Parts within {risk.radiusKm} km of Hingna
                </h2>
                <p className="text-xs text-text-muted">
                  Stock resilience by part: red = 0 holders, amber = 1 holder, green = 2 or more holders.
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-400/10 border border-amber-400/30 text-amber-200">
              Simulated data
            </span>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display text-xs font-bold text-text-muted uppercase tracking-wider">
              Active demand risk ({risk.atRisk.length})
            </h3>

            {risk.atRisk.length === 0 ? (
              <div className="p-5 rounded-lg border border-dashed border-border bg-surface text-xs text-text-muted">
                No demanded single-source parts flagged yet. Place a request (e.g. for{' '}
                <code className="font-mono text-text-primary">6205 2rs bearing</code> or{' '}
                <code className="font-mono text-text-primary">5/2 solenoid valve 24V</code>) to see live demand risk here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {risk.atRisk.map((item) => (
                  <ClusterRiskPartCard
                    key={item.partId}
                    item={item}
                    radiusKm={risk.radiusKm}
                    showDemand
                  />
                ))}
              </div>
            )}
          </div>

          {risk.singleSourceWatchlist.length > 0 && (
            <div className="pt-4 border-t border-border space-y-2.5">
              <h3 className="font-display text-xs font-bold text-text-muted uppercase tracking-wider">
                Structural watchlist ({risk.singleSourceWatchlist.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {risk.singleSourceWatchlist.map((item) => (
                  <ClusterRiskPartCard
                    key={item.partId}
                    item={item}
                    radiusKm={risk.radiusKm}
                    showDemand={false}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
