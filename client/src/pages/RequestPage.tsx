import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  Phone,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import { HOLDER_TYPE_LABELS, type RequestResponse, type TargetStatus } from '../types';

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function TargetBadge({ status }: { status: TargetStatus }) {
  if (status === 'accepted') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-green-50 text-green-900 border border-green-200">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Accepted
      </span>
    );
  }
  if (status === 'declined') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-red-50 text-red-900 border border-red-200">
        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
        Declined
      </span>
    );
  }
  if (status === 'no_response') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-surface text-text-muted border border-border">
        Closed (another holder accepted)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-300">
      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
      Pinged · waiting
    </span>
  );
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
      <div className="max-w-3xl mx-auto space-y-4 animate-pulse" aria-busy="true">
        <div className="h-28 bg-surface-elevated border border-border rounded-lg" />
        <div className="h-48 bg-surface-elevated border border-border rounded-lg" />
      </div>
    );
  }

  if (error || !reqData) {
    return (
      <div className="max-w-3xl mx-auto p-6 rounded-lg border border-red-200 bg-red-50 text-red-900 space-y-3">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm font-semibold">{error ?? 'Request not found'}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchRequest(undefined, false)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold underline cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
          <Link to="/" className="text-sm font-medium underline">
            Back to search
          </Link>
        </div>
      </div>
    );
  }

  const createdMs = Date.parse(reqData.createdAt);
  const firstQuoteMs = reqData.firstQuoteAt ? Date.parse(reqData.firstQuoteAt) : null;
  const elapsedMs = (firstQuoteMs ?? nowMs) - createdMs;
  const targetWindowMs = 15 * 60 * 1000;
  const remainingMs = Math.max(0, targetWindowMs - (nowMs - createdMs));

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text-primary min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          New search
        </Link>
        <span className="text-xs font-mono text-text-muted">Request ID: {reqData.id}</span>
      </div>

      {/* Status + Minutes-to-First-Quote Header */}
      <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {reqData.urgency === 'line_down' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-accent text-white">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  LINE DOWN
                </span>
              )}
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Status: {reqData.status}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold truncate">
              {reqData.partQuery}
            </h1>
            {reqData.matchedCanonicalCode && (
              <p className="text-xs text-text-muted">
                Matched code:{' '}
                <code className="font-mono text-text-primary px-1 py-0.5 rounded bg-surface border border-border">
                  {reqData.matchedCanonicalCode}
                </code>
              </p>
            )}
          </div>

          <div className="p-3 rounded border border-border bg-surface text-right shrink-0 min-w-[168px]">
            <p className="text-xs font-medium text-text-muted">
              {firstQuoteMs ? 'Minutes to first quote' : 'Waiting for first quote'}
            </p>
            <p className="text-2xl font-bold tabular-nums text-text-primary">
              {formatDuration(elapsedMs)}
            </p>
            {!firstQuoteMs && reqData.status === 'open' && (
              <p className="text-[11px] text-accent tabular-nums">
                15m target · {formatDuration(remainingMs)} left
              </p>
            )}
          </div>
        </div>

        {/* Winning Holder Contact Reveal */}
        {reqData.status === 'accepted' && reqData.acceptedHolder && (
          <div className="p-4 rounded-lg border-2 border-success bg-green-50 space-y-2">
            <div className="flex items-center gap-2 text-green-900 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              Holder confirmed! Contact revealed.
            </div>
            <p className="text-base font-bold text-text-primary">
              {reqData.acceptedHolder.holderName}
            </p>
            <p className="text-sm text-green-950">
              {HOLDER_TYPE_LABELS[reqData.acceptedHolder.holderType]} · {reqData.acceptedHolder.estate} ·{' '}
              <strong>ETA ~{reqData.acceptedHolder.etaMin ?? '?'} min</strong> (simulated courier)
            </p>
            <a
              href={`tel:${reqData.acceptedHolder.contactPhone}`}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded bg-success text-white font-semibold text-sm"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              {reqData.acceptedHolder.contactPhone}
            </a>
          </div>
        )}

        {reqData.status === 'open' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted pt-1 border-t border-border">
            <span>Auto-refreshing every 3 seconds… first holder to accept wins.</span>
            <Link
              to="/holder"
              className="font-semibold text-accent hover:underline"
            >
              Open Holder inbox to reply →
            </Link>
          </div>
        )}

        {reqData.status === 'expired' && (
          <div className="p-3 rounded border border-red-200 bg-red-50 text-red-900 text-sm">
            All pinged holders declined this request. Try searching again to reach other nearby units.
          </div>
        )}
      </section>

      {/* Pinged Holders List */}
      <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-3">
        <h2 className="text-base font-bold">
          Pinged holders ({reqData.targets.length})
        </h2>
        <div className="space-y-3">
          {reqData.targets.map((target) => (
            <div
              key={target.id}
              className={`p-4 rounded border space-y-2 ${
                target.status === 'accepted'
                  ? 'border-success bg-green-50/40'
                  : 'border-border bg-surface'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{target.holderName}</p>
                  <p className="text-xs text-text-muted">
                    {HOLDER_TYPE_LABELS[target.holderType]} · {target.estate} · Trust{' '}
                    {target.trustScore}/100
                  </p>
                </div>
                <TargetBadge status={target.status} />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
                {target.canonicalCode && (
                  <span className="font-mono font-semibold text-text-primary">
                    {target.canonicalCode}
                  </span>
                )}
                {target.qty !== null && (
                  <span>
                    Qty: {target.qty} {target.unit}
                  </span>
                )}
                {target.etaMin !== null && (
                  <span className="tabular-nums">ETA ~{target.etaMin} min</span>
                )}
              </div>

              <div className="text-xs flex items-center gap-1.5">
                {target.contactHidden ? (
                  <span className="inline-flex items-center gap-1 text-text-muted">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    {target.contactPhone}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-green-900">
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    {target.contactPhone}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
