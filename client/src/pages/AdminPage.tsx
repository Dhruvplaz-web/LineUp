import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import { HOLDER_TYPE_LABELS, type ClusterRiskResponse, type ImpactResponse } from '../types';

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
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
      <div className="bg-surface-elevated border border-border rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="w-5 h-5 text-accent" aria-hidden="true" />
            <h1 className="text-xl font-bold">Admin Impact & Cluster Risk</h1>
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-50 border border-amber-200 text-amber-900">
              Simulated data
            </span>
          </div>
          <p className="text-xs text-text-muted">
            All metrics update live as requests are created and accepted across MIDC Hingna.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-border bg-surface text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-red-200 bg-red-50 text-red-900 text-xs font-semibold hover:bg-red-100 cursor-pointer"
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
                className="min-h-[44px] px-3 rounded border border-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="p-3 rounded border border-green-200 bg-green-50 text-green-900 text-xs font-medium">
          {statusMessage}
        </div>
      )}

      {error && (
        <div className="p-4 rounded border border-red-200 bg-red-50 text-red-900 text-sm flex items-center gap-2">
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
                Minutes to first quote
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {impact.metrics.avgMinutesToFirstQuote !== null
                  ? `${impact.metrics.avgMinutesToFirstQuote} min`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted">Core urgency metric across requests</p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Request-to-part time
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {impact.metrics.avgRequestToPartMin !== null
                  ? `${impact.metrics.avgRequestToPartMin} min`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted">Accept lag + simulated courier ETA</p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Hidden-stock hit rate
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {impact.metrics.hiddenStockHitRatePct !== null
                  ? `${impact.metrics.hiddenStockHitRatePct}%`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted">
                {impact.metrics.hiddenStockHits} of {impact.counts.acceptedRequests} rescues from non-dealers
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Holder response rate
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {impact.metrics.holderResponseRatePct !== null
                  ? `${impact.metrics.holderResponseRatePct}%`
                  : '—'}
              </p>
              <p className="text-xs text-text-muted">
                {impact.counts.respondedTargets} of {impact.counts.totalTargets} pinged holders replied
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Downtime hours saved
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {impact.metrics.downtimeHoursSaved} hr
              </p>
              <p className="text-xs text-text-muted">
                Assumes {impact.assumptions.baselineExternalHours} hr external sourcing baseline
              </p>
            </div>

            <div className="bg-surface-elevated border border-border rounded-lg p-5 space-y-1">
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Idle stock used
              </p>
              <p className="text-3xl font-bold tabular-nums">
                {impact.metrics.idleStockUsedCount}
              </p>
              <p className="text-xs text-text-muted">
                Completed rescues ({impact.counts.totalRequests} total requests)
              </p>
            </div>
          </section>

          {/* Adjustable Rs/hour Assumption Slider */}
          <section className="bg-surface-elevated border border-amber-300 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-amber-100 text-amber-900 border border-amber-300">
                    Assumption
                  </span>
                  <h2 className="text-base font-bold">Estimated Downtime Value Saved</h2>
                </div>
                <p className="text-xs text-text-muted">
                  Adjust factory line downtime cost per hour to estimate rupee impact. {impact.assumptions.note}
                </p>
              </div>
              <p className="text-3xl font-bold tabular-nums text-accent">
                {formatInr(estimatedSaved)}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="downtime-slider" className="font-semibold">
                  Downtime cost per hour (Assumption)
                </label>
                <span className="font-mono font-bold tabular-nums">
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
                onChange={(e) => setCostPerHour(Number(e.target.value))}
                onMouseUp={(e) => void persistCostPerHour(Number((e.target as HTMLInputElement).value))}
                onTouchEnd={(e) => void persistCostPerHour(Number((e.target as HTMLInputElement).value))}
                className="w-full accent-amber-600 cursor-pointer"
              />
              <div className="flex items-center justify-between text-xs text-text-muted tabular-nums">
                <span>₹25,000 / hr</span>
                <button
                  type="button"
                  disabled={savingCost}
                  onClick={() => void persistCostPerHour(costPerHour)}
                  className="text-accent font-semibold underline cursor-pointer"
                >
                  {savingCost ? 'Saving…' : 'Save assumption'}
                </button>
                <span>₹5,00,000 / hr</span>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Cluster Risk View */}
      {risk && (
        <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-accent" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold">
                Cluster Risk · Single-source parts within {risk.radiusKm} km of Hingna
              </h2>
              <p className="text-xs text-text-muted">
                Flags parts with active request demand held by only 0 or 1 holder inside {risk.radiusKm} km.
              </p>
            </div>
          </div>

          {risk.atRisk.length === 0 ? (
            <div className="p-5 rounded border border-dashed border-border bg-surface text-xs text-text-muted">
              No demanded single-source parts flagged yet. Place a request (e.g. for{' '}
              <code className="font-mono text-text-primary">6205 2rs bearing</code> or{' '}
              <code className="font-mono text-text-primary">5/2 solenoid valve 24V</code>) to see live demand risk here.
            </div>
          ) : (
            <div className="space-y-2">
              {risk.atRisk.map((item) => (
                <div
                  key={item.partId}
                  className="p-4 rounded border border-amber-300 bg-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                      <span className="font-mono text-sm font-bold">{item.canonicalCode}</span>
                      <span className="text-xs font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-200 text-amber-950">
                        {item.riskLevel} risk
                      </span>
                    </div>
                    <p className="text-xs text-amber-950">{item.name}</p>
                    {item.nearbyHolders.length > 0 && (
                      <p className="text-xs text-amber-900">
                        Only holder within {risk.radiusKm} km: {item.nearbyHolders[0].holderName} (
                        {HOLDER_TYPE_LABELS[item.nearbyHolders[0].holderType]}, {item.nearbyHolders[0].distanceKm} km)
                      </p>
                    )}
                  </div>
                  <div className="text-xs font-semibold tabular-nums shrink-0 sm:text-right">
                    <div>{item.demandCount} requests</div>
                    <div className="text-amber-900">{item.holdersWithin10Km} holder within 10 km</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {risk.unmetDemand && risk.unmetDemand.length > 0 && (
            <div className="pt-3 border-t border-border space-y-2">
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Unmet demand (expired or unmatched requests — dealer stocking signal)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {risk.unmetDemand.map((item) => (
                  <div
                    key={item.partQuery}
                    className="p-3 rounded border border-red-200 bg-red-50 text-xs space-y-0.5"
                  >
                    <p className="font-semibold text-red-950 truncate">{item.partQuery}</p>
                    <p className="text-red-900 tabular-nums">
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
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Structural watchlist (0 or 1 holder within 10 km, no requests yet)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {risk.singleSourceWatchlist.map((item) => (
                  <div
                    key={item.partId}
                    className="p-3 rounded border border-border bg-surface text-xs space-y-0.5"
                  >
                    <p className="font-mono font-semibold text-text-primary">{item.canonicalCode}</p>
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
