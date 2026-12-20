import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'react-qr-code';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Lock,
  MessageSquare,
  Phone,
  Printer,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import {
  DISPATCH_TERMS_LABELS,
  HOLDER_TYPE_LABELS,
  type RequestResponse,
  type TargetStatus,
} from '../types';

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
  const [showGatePass, setShowGatePass] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [expanding, setExpanding] = useState(false);
  const [expandMessage, setExpandMessage] = useState<string | null>(null);

  async function handleExpandWave() {
    if (!id || expanding) return;
    setExpanding(true);
    setExpandMessage(null);
    try {
      const res = await apiFetch(`/api/requests/${encodeURIComponent(id)}/expand`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lat: 21.1, lng: 78.99 }),
      });
      const json = (await res.json()) as RequestResponse & { addedCount?: number; error?: string };
      if (!res.ok) {
        setExpandMessage(json.error ?? 'Could not expand wave.');
        return;
      }
      setReqData(json);
      setExpandMessage(`Expanded wave: pinged ${json.addedCount ?? 'more'} additional distinct holder(s).`);
    } catch (err) {
      setExpandMessage((err as Error).message || 'Could not expand wave.');
    } finally {
      setExpanding(false);
    }
  }

  useEffect(() => {
    if (!showGatePass) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setShowGatePass(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGatePass]);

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
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text-primary min-h-[44px]"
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
        {reqData.status === 'accepted' && reqData.acceptedHolder && (() => {
          const holder = reqData.acceptedHolder;
          const termsLabel = reqData.dispatchTerms
            ? DISPATCH_TERMS_LABELS[reqData.dispatchTerms]
            : DISPATCH_TERMS_LABELS.loan_48h;
          const gatePassId = reqData.gatePassId ?? `GP-${reqData.id.slice(-5).toUpperCase()}`;
          const pickupCode = reqData.pickupCode ?? `PK-${reqData.id.slice(-4).toUpperCase()}`;
          const waDigits = holder.contactPhone.replace(/\D/g, '');
          const waTarget = waDigits.length === 10 ? `91${waDigits}` : waDigits;
          const handoffMsg = [
            `PartRescue Emergency Dispatch (${gatePassId} · Pickup ${pickupCode})`,
            `Part: ${holder.canonicalCode ?? reqData.partQuery} (Qty ${holder.qty ?? 1} ${holder.unit ?? 'pcs'})`,
            `From: ${holder.holderName} (${holder.estate})`,
            `Terms: ${termsLabel}`,
            `Est. ETA: ~${holder.etaMin ?? '?'} min (simulated)`,
            `Ref: ${reqData.id}`,
          ].join('\n');

          return (
            <div className="p-4 rounded-lg border-2 border-success bg-green-50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-green-900 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  Holder confirmed! Contact revealed.
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white border border-green-300 text-green-900">
                    {gatePassId}
                  </span>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-text-primary text-surface-elevated">
                    Pickup: {pickupCode}
                  </span>
                </div>
              </div>
              <div className="space-y-0.5">
                <p className="text-base font-bold text-text-primary">{holder.holderName}</p>
                <p className="text-sm text-green-950">
                  {HOLDER_TYPE_LABELS[holder.holderType]} · {holder.estate} ·{' '}
                  <strong>ETA ~{holder.etaMin ?? '?'} min</strong> (simulated courier)
                </p>
                <p className="text-xs font-medium text-green-900">Terms: {termsLabel}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={`tel:${holder.contactPhone}`}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded bg-success text-white font-semibold text-sm"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  {holder.contactPhone}
                </a>
                <button
                  type="button"
                  onClick={() => setShowGatePass(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-green-300 bg-white text-green-950 text-xs font-semibold hover:bg-green-100 cursor-pointer"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  Print Gate-Pass
                </button>
                <a
                  href={`https://wa.me/${waTarget}?text=${encodeURIComponent(handoffMsg)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-green-300 bg-white text-green-950 text-xs font-semibold hover:bg-green-100"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  WhatsApp handoff
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(handoffMsg);
                    setCopiedMsg(true);
                    window.setTimeout(() => setCopiedMsg(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-border bg-white text-text-primary text-xs font-semibold hover:bg-surface cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  {copiedMsg ? 'Copied!' : 'Copy details'}
                </button>
              </div>
              <p className="text-[11px] text-green-900">
                Simulated demo phone number · Gate-pass is for demo dispatch workflow (not a tax invoice).
              </p>
            </div>
          );
        })()}

        {reqData.status === 'open' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted pt-2 border-t border-border">
            <span>Auto-refreshing every 3 seconds… first holder to accept wins.</span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={expanding}
                onClick={() => void handleExpandWave()}
                className="min-h-[44px] px-3 rounded border border-accent text-accent font-semibold hover:bg-amber-50 disabled:opacity-50 cursor-pointer"
              >
                {expanding ? 'Expanding…' : 'Ping next 5 holders'}
              </button>
              <Link
                to="/holder"
                className="min-h-[44px] inline-flex items-center font-semibold text-accent hover:underline"
              >
                Open Holder inbox →
              </Link>
            </div>
          </div>
        )}

        {reqData.status === 'expired' && (
          <div className="p-4 rounded border border-red-200 bg-red-50 text-red-900 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              All pinged holders declined this request. Expand the wave to ping the next nearby units, or broaden your search.
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={expanding}
                onClick={() => void handleExpandWave()}
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded bg-accent text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {expanding ? 'Expanding…' : 'Expand wave (+5)'}
              </button>
              <Link
                to={`/results?${new URLSearchParams({ q: reqData.partQuery, estate: 'Hingna', urgency: reqData.urgency }).toString()}`}
                className="inline-flex items-center justify-center min-h-[44px] px-3 rounded bg-text-primary text-surface-elevated text-xs font-semibold"
              >
                Search again
              </Link>
            </div>
          </div>
        )}

        {expandMessage && (
          <p role="status" className="text-xs font-medium text-text-primary bg-surface border border-border rounded px-3 py-2">
            {expandMessage}
          </p>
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

      {/* Printable Official Digital Gate-Pass Modal */}
      {showGatePass && reqData.acceptedHolder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gate-pass-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowGatePass(false)}
        >
          <div
            className="gate-pass-sheet bg-white text-text-primary border border-border rounded-lg max-w-xl w-full shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-text-primary text-surface-elevated p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  PartRescue · MIDC Hingna Emergency Dispatch
                </p>
                <h2 id="gate-pass-title" className="text-xl font-bold mt-1">
                  Returnable / Emergency Gate-Pass
                </h2>
                <p className="font-mono text-xs text-zinc-300 mt-0.5">
                  PASS ID: {reqData.gatePassId ?? `GP-${reqData.id.slice(-5).toUpperCase()}`} · REF: {reqData.id}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close gate pass"
                onClick={() => setShowGatePass(false)}
                className="no-print min-w-[44px] min-h-[44px] rounded hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface rounded border border-border p-3 text-xs">
                <div>
                  <p className="text-text-muted uppercase font-semibold">Issuing holder</p>
                  <p className="font-bold text-text-primary">{reqData.acceptedHolder.holderName}</p>
                  <p className="text-text-muted">{reqData.acceptedHolder.estate} · {reqData.acceptedHolder.contactPhone}</p>
                </div>
                <div>
                  <p className="text-text-muted uppercase font-semibold">Authorized part</p>
                  <p className="font-mono font-bold text-text-primary">
                    {reqData.acceptedHolder.canonicalCode ?? reqData.partQuery}
                  </p>
                  <p className="text-text-muted">
                    Qty: {reqData.acceptedHolder.qty ?? 1} {reqData.acceptedHolder.unit ?? 'pcs'}
                  </p>
                </div>
                <div>
                  <p className="text-text-muted uppercase font-semibold">Dispatch terms</p>
                  <p className="font-semibold text-text-primary">
                    {reqData.dispatchTerms ? DISPATCH_TERMS_LABELS[reqData.dispatchTerms] : DISPATCH_TERMS_LABELS.loan_48h}
                  </p>
                </div>
                <div>
                  <p className="text-text-muted uppercase font-semibold">Issued / ETA</p>
                  <p className="font-semibold text-text-primary tabular-nums">
                    {new Date(reqData.acceptedAt ?? reqData.createdAt).toLocaleString('en-IN')}
                  </p>
                  <p className="text-text-muted">Est. transit ~{reqData.acceptedHolder.etaMin ?? '?'} min (simulated)</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border border-dashed border-zinc-400 rounded p-3 text-xs">
                <div className="space-y-3 flex-1 min-w-[200px]">
                  <div>
                    <p className="font-semibold uppercase text-text-muted">Pickup handover code</p>
                    <p className="font-mono text-lg font-bold text-text-primary tracking-wider">
                      {reqData.pickupCode ?? `PK-${reqData.id.slice(-4).toUpperCase()}`}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-3">
                    <div className="border-t border-zinc-400 pt-1 text-text-muted">Storekeeper / Issuer</div>
                    <div className="border-t border-zinc-400 pt-1 text-text-muted">Runner / Receiving Engineer</div>
                  </div>
                </div>
                <div className="p-2 bg-white border border-border rounded shrink-0 flex flex-col items-center gap-1">
                  <QRCode
                    value={`PARTRESCUE|${reqData.gatePassId ?? reqData.id}|${reqData.pickupCode ?? reqData.id.slice(-4).toUpperCase()}|${reqData.id}`}
                    size={88}
                    level="M"
                  />
                  <span className="text-[10px] font-mono text-text-muted">Scan at gate</span>
                </div>
              </div>

              <p className="text-[11px] text-text-muted">
                Simulated demo data. This slip accelerates factory gate exit and handover tracking; settle GST invoicing or 48-hr replacement directly between parties.
              </p>

              <div className="no-print flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowGatePass(false)}
                  className="min-h-[44px] px-3 rounded border border-border text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded bg-text-primary text-surface-elevated text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  Print slip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
