import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  MinusCircle,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { RequestMap } from '../components/RequestMap';
import {
  HOLDER_TYPE_LABELS,
  type RequestResponse,
  type RequestStatus,
  type TargetStatus,
} from '../types';

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function getChipStatus(status: TargetStatus): 'Pinged' | 'Accepted' | 'Closed' {
  if (status === 'accepted') return 'Accepted';
  if (status === 'pinged') return 'Pinged';
  return 'Closed';
}

function TargetChip({ status }: { status: TargetStatus }) {
  const label = getChipStatus(status);
  if (label === 'Accepted') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-400/10 text-emerald-200 border border-emerald-400/30 shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
        Accepted
      </span>
    );
  }
  if (label === 'Closed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-surface text-text-muted border border-border shrink-0">
        <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
        Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-amber-400/10 text-amber-200 border border-amber-400/30 shrink-0">
      <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
      Pinged
    </span>
  );
}

function RequestStatusBadge({ status }: { status: RequestStatus }) {
  if (status === 'accepted') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-400/10 text-emerald-200 border border-emerald-400/30">
        <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
        Accepted
      </span>
    );
  }
  if (status === 'open') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-amber-400/10 text-amber-200 border border-amber-400/30">
        <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
        Open
      </span>
    );
  }
  if (status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-surface text-text-muted border border-border">
        <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
        Expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-surface text-text-muted border border-border">
      <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
      Cancelled
    </span>
  );
}

function getLiveStatusSummary(reqData: RequestResponse): string {
  const pingedCount = reqData.targets.filter((t) => t.status === 'pinged').length;
  if (reqData.status === 'accepted' && reqData.acceptedHolder) {
    const etaPart =
      reqData.acceptedHolder.etaMin !== null
        ? `ETA ~${reqData.acceptedHolder.etaMin} min`
        : 'ETA pending';
    return `Accepted by ${reqData.acceptedHolder.holderName} (${etaPart}). Contact phone number is now revealed.`;
  }
  if (reqData.status === 'open') {
    return `Waiting for first quote from ${pingedCount} pinged ${
      pingedCount === 1 ? 'holder' : 'holders'
    }. Auto-refreshing every 3 seconds.`;
  }
  if (reqData.status === 'expired') {
    return 'Request closed: all pinged holders declined.';
  }
  return 'Request cancelled.';
}

export function RequestPage() {
  const { id } = useParams();
  const { apiFetch } = usePersona();
  const [reqData, setReqData] = useState<RequestResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  async function fetchRequest(signal?: AbortSignal, silent = false) {
    if (!id) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/requests/${encodeURIComponent(id)}`, { signal });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Could not load request (HTTP ${res.status})`);
      }
      const json = (await res.json()) as RequestResponse;
      setReqData(json);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError((err as Error).message || 'Unable to load request status.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  // Poll every 3 seconds while request is open
  useEffect(() => {
    const controller = new AbortController();
    void fetchRequest(controller.signal, false);

    const pollTimer = window.setInterval(() => {
      void fetchRequest(controller.signal, true);
    }, 3000);

    return () => {
      controller.abort();
      window.clearInterval(pollTimer);
    };
  }, [id]);

  // Tick timer every second while waiting for first quote
  useEffect(() => {
    if (reqData?.firstQuoteAt) return;
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [reqData?.firstQuoteAt]);

  if (loading) {
    return (
      <div
        className="max-w-5xl mx-auto space-y-4 motion-safe:animate-pulse"
        aria-busy="true"
        aria-label="Loading request status"
      >
        <div className="flex items-center justify-between">
          <div className="h-11 w-32 rounded bg-surface-elevated border border-border" />
          <div className="h-5 w-36 rounded bg-surface-elevated border border-border" />
        </div>
        <div className="h-44 rounded-lg bg-surface-elevated border border-border p-5 space-y-3">
          <div className="h-4 w-40 rounded bg-surface" />
          <div className="h-12 w-36 rounded bg-surface" />
          <div className="h-5 w-64 rounded bg-surface" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-lg bg-surface-elevated border border-border p-5 space-y-3">
            <div className="h-5 w-44 rounded bg-surface" />
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-20 rounded bg-surface border border-border" />
            ))}
          </div>
          <div className="lg:col-span-5 h-[360px] rounded-lg bg-surface-elevated border border-border" />
        </div>
      </div>
    );
  }

  if (error || !reqData) {
    return (
      <div
        role="alert"
        className="max-w-3xl mx-auto p-6 rounded-lg border-2 border-border bg-surface-elevated text-text-primary space-y-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <h1 className="font-display text-lg font-bold">Could not load rescue request</h1>
            <p className="text-sm text-text-muted">{error ?? 'Request not found'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchRequest(undefined, false)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded bg-accent hover:bg-accent-hover text-[#04130C] text-sm font-semibold cursor-pointer transition-colors motion-reduce:transition-none"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded border border-border bg-surface text-sm font-semibold text-text-primary hover:bg-white/10 transition-colors motion-reduce:transition-none"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to search
          </Link>
        </div>
      </div>
    );
  }

  const createdMs = Date.parse(reqData.createdAt);
  const firstQuoteMs = reqData.firstQuoteAt ? Date.parse(reqData.firstQuoteAt) : null;
  const elapsedMs = Math.max(0, (firstQuoteMs ?? nowMs) - createdMs);
  const timerFrozen = firstQuoteMs !== null;
  const targetWindowMs = 15 * 60 * 1000;
  const remainingMs = Math.max(0, targetWindowMs - (nowMs - createdMs));
  const acceptedHolder =
    reqData.status === 'accepted' &&
    reqData.acceptedHolder &&
    !reqData.acceptedHolder.contactHidden
      ? reqData.acceptedHolder
      : null;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text-primary min-h-[44px] px-1"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          New search
        </Link>
        <div className="flex items-center gap-2 text-xs text-text-muted">
          {reqData.simulated && (
            <span className="px-2 py-0.5 rounded bg-amber-400/10 border border-amber-400/30 text-amber-200 font-medium">
              Simulated data
            </span>
          )}
          <span className="font-mono">Request {reqData.id}</span>
        </div>
      </div>

      {/* LINE DOWN hazard-tape strip */}
      {reqData.urgency === 'line_down' && (
        <div className="rounded-lg bg-danger text-white hazard-tape px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 font-display font-bold text-sm tracking-wide uppercase">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>LINE DOWN</span>
          </div>
          <span className="text-xs font-semibold bg-black/25 px-2.5 py-1 rounded">
            Priority rescue · Top {reqData.targets.length} nearby holders pinged
          </span>
        </div>
      )}

      {/* Large Minutes to First Quote Timer + Request Status */}
      <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
        <div
          className={`rounded-lg border-2 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            timerFrozen
              ? 'border-success bg-emerald-400/10 text-emerald-200'
              : 'border-border bg-surface text-text-primary'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Minutes to first quote
            </p>
            <p
              className={`font-display text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight ${
                timerFrozen ? 'text-success' : 'text-text-primary'
              }`}
            >
              {formatDuration(elapsedMs)}
            </p>
          </div>

          <div className="sm:text-right space-y-1">
            {timerFrozen ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-surface-elevated text-success border border-emerald-400/30">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                First quote received · Timer frozen
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-amber-400/10 text-amber-200 border border-amber-400/30 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                {reqData.status === 'open'
                  ? `15:00 target · ${formatDuration(remainingMs)} left`
                  : 'No quote recorded'}
              </span>
            )}
            <p className="text-xs text-text-muted">
              Started {new Date(createdMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>

        {/* Part identity & live status region */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <RequestStatusBadge status={reqData.status} />
            {reqData.urgency === 'normal' && (
              <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-medium bg-surface text-text-muted border border-border">
                Normal priority
              </span>
            )}
            {reqData.matchedCanonicalCode && (
              <code className="font-mono text-xs font-semibold text-text-primary px-2 py-1 rounded bg-surface border border-border">
                {reqData.matchedCanonicalCode}
              </code>
            )}
          </div>

          <h1 className="font-display text-xl sm:text-2xl font-bold break-words">
            {reqData.partQuery}
          </h1>

          <div
            aria-live="polite"
            aria-atomic="true"
            className="text-sm text-text-muted pt-1"
          >
            {getLiveStatusSummary(reqData)}
          </div>
        </div>

        {/* Accepted Holder Phone Reveal Panel */}
        {acceptedHolder && (
          <div className="animate-reveal-expand p-4 sm:p-5 rounded-lg border-2 border-success bg-emerald-400/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200 font-display font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                <span>Holder accepted — contact revealed</span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-surface-elevated text-emerald-200 border border-emerald-400/30 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                ETA ~{acceptedHolder.etaMin ?? '?'} min
              </span>
            </div>

            <div className="space-y-1">
              <p className="font-display text-lg font-bold text-text-primary">
                {acceptedHolder.holderName}
              </p>
              <p className="text-sm text-emerald-200">
                {HOLDER_TYPE_LABELS[acceptedHolder.holderType]} · {acceptedHolder.estate} · Simulated data
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="font-mono text-base font-bold text-emerald-200">
                {acceptedHolder.contactPhone}
              </p>
              <a
                href={`tel:${acceptedHolder.contactPhone}`}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded bg-success hover:bg-emerald-600 text-[#04130C] font-semibold text-sm transition-colors motion-reduce:transition-none shrink-0"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Call now</span>
              </a>
            </div>
          </div>
        )}

        {reqData.status === 'open' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted pt-2 border-t border-border">
            <span>First holder to accept locks the rescue and reveals phone contact.</span>
            <Link
              to="/holder"
              className="inline-flex items-center min-h-[44px] font-semibold text-accent hover:text-accent-hover hover:underline"
            >
              Open Holder inbox to reply →
            </Link>
          </div>
        )}

        {reqData.status === 'expired' && (
          <div className="p-3 rounded border border-border bg-surface text-text-primary text-sm flex flex-wrap items-center justify-between gap-3">
            <span>All pinged holders declined this request. Try searching again to reach other units.</span>
            <Link
              to="/"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded bg-accent hover:bg-accent-hover text-[#04130C] text-xs font-semibold"
            >
              Search again
            </Link>
          </div>
        )}
      </section>

      {/* Target Holders Timeline + Live Dispatch Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-7 bg-surface-elevated border border-border rounded-lg p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">
            Target holders timeline ({reqData.targets.length})
          </h2>
          <span className="text-xs text-text-muted">First accept wins</span>
        </div>

        <ol className="relative space-y-3">
          {reqData.targets.map((target, index) => {
            const chip = getChipStatus(target.status);
            const isClosed = chip === 'Closed';
            const isAccepted = chip === 'Accepted';
            const hasNext = index < reqData.targets.length - 1;

            return (
              <li key={target.id} className="relative pl-8">
                {hasNext && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[11px] top-7 bottom-[-12px] w-px bg-border"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-4 w-6 h-6 rounded-full border flex items-center justify-center ${
                    isAccepted
                      ? 'bg-emerald-400/10 border-success text-success'
                      : isClosed
                        ? 'bg-surface border-border text-text-muted'
                        : 'bg-amber-400/10 border-accent text-accent'
                  }`}
                >
                  {isAccepted ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : isClosed ? (
                    <MinusCircle className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                </span>

                <div
                  className={`p-4 rounded-lg border space-y-2 transition-colors motion-reduce:transition-none ${
                    isAccepted
                      ? 'border-success bg-emerald-400/5'
                      : isClosed
                        ? 'border-border bg-surface/70 opacity-65'
                        : 'border-border bg-surface-elevated'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-display font-bold text-sm text-text-primary truncate">
                        {target.holderName}
                      </p>
                      <p className="text-xs text-text-muted flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          {target.estate}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {target.etaMin !== null
                            ? `ETA ~${target.etaMin} min`
                            : `Avg ~${target.avgResponseMin} min`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{HOLDER_TYPE_LABELS[target.holderType]}</span>
                      </p>
                    </div>

                    <TargetChip status={target.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                    {target.canonicalCode && (
                      <code className="font-mono font-semibold text-text-primary px-1.5 py-0.5 rounded bg-surface border border-border">
                        {target.canonicalCode}
                      </code>
                    )}
                    {target.qty !== null && (
                      <span>
                        Qty: {target.qty} {target.unit}
                      </span>
                    )}
                    <span className="tabular-nums">Trust {target.trustScore}/100</span>
                    {target.status === 'declined' && <span>Declined</span>}
                    {target.status === 'no_response' && <span>Another holder accepted</span>}
                  </div>

                  <div className="text-xs flex items-center gap-1.5">
                    {target.contactHidden ? (
                      <span className="inline-flex items-center gap-1 text-text-muted">
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        {target.contactPhone}
                      </span>
                    ) : (
                      <a
                        href={`tel:${target.contactPhone}`}
                        className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-emerald-200 underline"
                      >
                        <Phone className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                        {target.contactPhone}
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

        <div className="lg:col-span-5 lg:sticky lg:top-20 min-w-0">
          <ErrorBoundary fallbackTitle="Map could not be loaded">
            <RequestMap targets={reqData.targets} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}
