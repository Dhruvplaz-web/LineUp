import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Inbox,
  Package,
  Plus,
  RefreshCw,
  Upload,
  XCircle,
} from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import {
  DISPATCH_TERMS_LABELS,
  HOLDER_TYPE_LABELS,
  type CsvPreviewResponse,
  type CsvPreviewRow,
  type DispatchTerms,
  type HolderInboxItem,
  type HolderSummary,
  type StockItem as SharedStockItem,
} from '../types';

type StockItem = SharedStockItem & { humanConfirmed: boolean };

const DAY_MS = 86_400_000;

export function stockFreshness(item: StockItem, now: number) {
  const age = now - Date.parse(item.lastConfirmedAt);
  if (age > 30 * DAY_MS) return 'red';
  if (!Number.isFinite(age) || age > 7 * DAY_MS || !item.humanConfirmed) return 'amber';
  return 'green';
}

export function holderStockView(stock: StockItem[], onlyNeedsConfirm: boolean, now: number) {
  const rows = stock.map((item) => ({ item, freshness: stockFreshness(item, now) }));
  const pending = rows.filter((row) => row.freshness !== 'green');
  return {
    pendingCount: pending.length,
    visibleStock: onlyNeedsConfirm && pending.length > 0 ? pending : rows,
  };
}

const SAMPLE_MESSY_CSV = `Item Desc,Qty Avail,UOM,Cond
SKF 6205 2RSH bearing,4 pcs,,New
FAG 6205-2Z surplus,6,nos,new
NBC 6204 rs berng,3,each,New
Fenner V-belt A 42,5,pcs,new
lovejy spidr l095,2,pcs,used
Unknown custom spacer 14mm,1,pc,new`;

function formatAgo(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

export function HolderPage() {
  const { apiFetch } = usePersona();
  const [holders, setHolders] = useState<HolderSummary[]>([]);
  const [selectedHolderId, setSelectedHolderId] = useState<string>(() => {
    try {
      return localStorage.getItem('partrescue_holder_id') ?? '';
    } catch {
      return '';
    }
  });

  // Inbox state
  const [inbox, setInbox] = useState<HolderInboxItem[]>([]);
  const [etaDrafts, setEtaDrafts] = useState<Record<string, string>>({});
  const [termsDrafts, setTermsDrafts] = useState<Record<string, DispatchTerms>>({});
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    kind: 'ok' | 'err';
    text: string;
    requestId?: string;
  } | null>(null);

  // Stock state
  const [stock, setStock] = useState<StockItem[]>([]);
  const [loadingStock, setLoadingStock] = useState(true);
  const [stockError, setStockError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [onlyNeedsConfirm, setOnlyNeedsConfirm] = useState(false);

  // Add item form (only raw_name required!)
  const [newRawName, setNewRawName] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newCondition, setNewCondition] = useState<'new' | 'used' | 'refurbished'>('new');
  const [addingItem, setAddingItem] = useState(false);
  const [addFeedback, setAddFeedback] = useState<string | null>(null);

  // CSV / Paste preview/commit state
  const [pastedText, setPastedText] = useState('');
  const [csvPreview, setCsvPreview] = useState<CsvPreviewResponse | null>(null);
  const [csvRows, setCsvRows] = useState<CsvPreviewRow[]>([]);
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvMessage, setCsvMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadHolders() {
      try {
        const res = await apiFetch('/api/holders', { signal: controller.signal });
        if (!res.ok) throw new Error('Could not load holders list');
        const json = (await res.json()) as { holders: HolderSummary[] };
        setHolders(json.holders);
        if (!selectedHolderId && json.holders.length > 0) {
          const preferred = json.holders.find((h) => h.id === 'h-01')?.id ?? json.holders[0].id;
          setSelectedHolderId(preferred);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setInboxError((err as Error).message);
        }
      }
    }
    void loadHolders();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedHolderId) return;
    try {
      localStorage.setItem('partrescue_holder_id', selectedHolderId);
    } catch {
      // Ignore storage errors
    }
  }, [selectedHolderId]);

  async function loadInbox(holderId: string, signal?: AbortSignal) {
    if (!holderId) return;
    setLoadingInbox(true);
    setInboxError(null);
    try {
      const res = await apiFetch(
        `/api/requests?holderId=${encodeURIComponent(holderId)}`,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to load inbox (HTTP ${res.status})`);
      const json = (await res.json()) as { items: HolderInboxItem[] };
      setInbox(json.items);
      setEtaDrafts((prev) => {
        const next = { ...prev };
        for (const item of json.items) {
          if (next[item.targetId] === undefined) {
            next[item.targetId] = String(item.etaMin ?? 20);
          }
        }
        return next;
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setInboxError((err as Error).message || 'Could not load incoming requests.');
    } finally {
      setLoadingInbox(false);
    }
  }

  async function loadStock(holderId: string, signal?: AbortSignal) {
    if (!holderId) return;
    setLoadingStock(true);
    setStockError(null);
    try {
      const res = await apiFetch(
        `/api/holders/${encodeURIComponent(holderId)}/stock`,
        { signal }
      );
      if (!res.ok) throw new Error(`Failed to load stock (HTTP ${res.status})`);
      const json = (await res.json()) as { items: StockItem[] };
      setStock(json.items);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setStockError((err as Error).message || 'Could not load stock list.');
    } finally {
      setLoadingStock(false);
    }
  }

  useEffect(() => {
    if (!selectedHolderId) return;
    const controller = new AbortController();
    void loadInbox(selectedHolderId, controller.signal);
    void loadStock(selectedHolderId, controller.signal);
    const timer = window.setInterval(() => {
      void loadInbox(selectedHolderId, controller.signal);
    }, 5000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [selectedHolderId]);

  async function handleRespond(item: HolderInboxItem, action: 'accept' | 'decline') {
    setActionBusy(item.targetId);
    setActionMessage(null);
    try {
      const etaNum = Number(etaDrafts[item.targetId] ?? item.etaMin ?? 20);
      const dispatchTerms: DispatchTerms = termsDrafts[item.targetId] ?? 'loan_48h';
      const res = await apiFetch(`/api/requests/${encodeURIComponent(item.requestId)}/respond`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          holderId: selectedHolderId,
          action,
          ...(action === 'accept'
            ? {
                ...(Number.isFinite(etaNum) && etaNum > 0 ? { etaMin: Math.round(etaNum) } : {}),
                dispatchTerms,
              }
            : {}),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `Response failed (HTTP ${res.status})`);
      setActionMessage({
        kind: 'ok',
        text:
          action === 'accept'
            ? 'Accepted! Contact revealed to engineer. Other pinged holders are now closed.'
            : 'Request declined.',
        requestId: item.requestId,
      });
      await loadInbox(selectedHolderId);
    } catch (err) {
      setActionMessage({ kind: 'err', text: (err as Error).message || 'Could not send response.' });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleConfirmStock(stockId: string) {
    setConfirmingId(stockId);
    try {
      const res = await apiFetch(`/api/stock/${encodeURIComponent(stockId)}/confirm`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`Confirm failed (HTTP ${res.status})`);
      const json = (await res.json()) as { item: StockItem };
      setStock((prev) => prev.map((s) => (s.id === stockId ? json.item : s)));
    } catch (err) {
      setStockError((err as Error).message || 'Could not confirm stock.');
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault();
    if (!newRawName.trim() || !selectedHolderId) return;
    setAddingItem(true);
    setAddFeedback(null);
    setStockError(null);
    try {
      const qtyNum = Number(newQty);
      const res = await apiFetch(`/api/holders/${encodeURIComponent(selectedHolderId)}/stock`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          raw_name: newRawName.trim(),
          qty: Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 1,
          unit: newUnit.trim() || 'pcs',
          condition: newCondition,
          surplus_only: true,
        }),
      });
      const json = (await res.json()) as {
        item?: StockItem;
        mapping?: { canonicalCode: string | null; confidence: number };
        error?: string;
      };
      if (!res.ok || !json.item) {
        throw new Error(json.error ?? 'Failed to add item');
      }
      setStock((prev) => [json.item!, ...prev]);
      setNewRawName('');
      setNewQty('1');
      setAddFeedback(
        json.mapping?.canonicalCode
          ? `Added! Mapped to ${json.mapping.canonicalCode} (${Math.round(json.mapping.confidence * 100)}% confidence).`
          : 'Added as raw text — still searchable.'
      );
    } catch (err) {
      setStockError((err as Error).message || 'Failed to add item.');
    } finally {
      setAddingItem(false);
    }
  }

  async function handleCsvUpload(file: File) {
    if (!selectedHolderId) return;
    setCsvBusy(true);
    setCsvMessage(null);
    setCsvPreview(null);
    setCsvRows([]);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch(
        `/api/holders/${encodeURIComponent(selectedHolderId)}/stock/upload`,
        { method: 'POST', body: formData }
      );
      const json = (await res.json()) as CsvPreviewResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `CSV upload failed (HTTP ${res.status})`);
      setCsvPreview(json);
      setCsvRows(json.rows);
    } catch (err) {
      setCsvMessage({ kind: 'err', text: (err as Error).message || 'Could not parse CSV file.' });
    } finally {
      setCsvBusy(false);
    }
  }

  async function handlePastePreview() {
    if (!selectedHolderId || !pastedText.trim()) return;
    setCsvBusy(true);
    setCsvMessage(null);
    setCsvPreview(null);
    setCsvRows([]);
    try {
      const trimmed = pastedText.trim();
      const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
      const hasHeader = /(item|part|desc|name|material|qty|quantity|uom)/i.test(firstLine);
      const csv = hasHeader ? trimmed : `Item Desc,Qty Avail\n${trimmed}`;
      const res = await apiFetch(
        `/api/holders/${encodeURIComponent(selectedHolderId)}/stock/upload`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ csv }),
        }
      );
      const json = (await res.json()) as CsvPreviewResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `Preview failed (HTTP ${res.status})`);
      setCsvPreview(json);
      setCsvRows(json.rows);
    } catch (err) {
      setCsvMessage({ kind: 'err', text: (err as Error).message || 'Could not preview pasted text.' });
    } finally {
      setCsvBusy(false);
    }
  }

  async function handleCommitCsv() {
    if (!selectedHolderId) return;
    const selected = csvRows.filter((r) => r.include);
    if (selected.length === 0) {
      setCsvMessage({ kind: 'err', text: 'Select at least one row to import.' });
      return;
    }
    setCsvBusy(true);
    setCsvMessage(null);
    try {
      const res = await apiFetch(
        `/api/holders/${encodeURIComponent(selectedHolderId)}/stock/upload/commit`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            rows: selected.map((r) => ({
              raw_name: r.raw_name,
              qty: r.qty,
              unit: r.unit,
              condition: r.condition,
              part_id: r.part_id,
            })),
          }),
        }
      );
      const json = (await res.json()) as { insertedCount?: number; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Commit failed');
      setCsvMessage({
        kind: 'ok',
        text: `Imported ${json.insertedCount ?? selected.length} items into surplus stock.`,
      });
      setCsvPreview(null);
      setCsvRows([]);
      await loadStock(selectedHolderId);
    } catch (err) {
      setCsvMessage({ kind: 'err', text: (err as Error).message || 'Could not commit CSV rows.' });
    } finally {
      setCsvBusy(false);
    }
  }

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_MESSY_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-messy-surplus.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeHolder = holders.find((h) => h.id === selectedHolderId);
  const includedCount = csvRows.filter((r) => r.include).length;
  const { pendingCount, visibleStock } = holderStockView(stock, onlyNeedsConfirm, Date.now());

  useEffect(() => {
    if (pendingCount === 0) setOnlyNeedsConfirm(false);
  }, [pendingCount]);

  return (
    <div className="space-y-6">
      <div className="bg-surface-elevated border border-border rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-xl font-bold">Holder Workspace</h1>
          <p className="text-xs text-text-muted">
            Surplus only · Contact numbers stay hidden until you accept a request.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="holder-picker" className="text-xs font-medium text-text-muted">
            Acting as:
          </label>
          <select
            id="holder-picker"
            value={selectedHolderId}
            onChange={(e) => {
              setActionMessage(null);
              setAddFeedback(null);
              setCsvPreview(null);
              setCsvRows([]);
              setCsvMessage(null);
              setOnlyNeedsConfirm(false);
              setSelectedHolderId(e.target.value);
            }}
            className="min-h-[44px] px-3 py-2 rounded border border-border bg-surface text-sm font-medium text-text-primary max-w-[260px]"
          >
            {holders.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.estate})
              </option>
            ))}
          </select>
        </div>
      </div>

      {actionMessage && (
        <div
          role="status"
          className={`p-3 rounded border text-sm flex flex-wrap items-center justify-between gap-2 ${
            actionMessage.kind === 'ok'
              ? 'bg-emerald-400/10 border-emerald-400/30 text-emerald-200'
              : 'bg-red-500/10 border-red-400/30 text-red-200'
          }`}
        >
          <span>{actionMessage.text}</span>
          {actionMessage.requestId && (
            <Link to={`/request/${actionMessage.requestId}`} className="font-semibold underline">
              View engineer status →
            </Link>
          )}
        </div>
      )}

      {/* Incoming Requests Inbox */}
      <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Inbox className="w-5 h-5 text-accent" aria-hidden="true" />
            <h2 className="text-base font-bold">
              Incoming Requests {activeHolder ? `· ${HOLDER_TYPE_LABELS[activeHolder.type]}` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadInbox(selectedHolderId)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-border text-xs font-semibold hover:bg-surface cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {loadingInbox && inbox.length === 0 && (
          <div className="h-20 bg-surface rounded border border-border animate-pulse" />
        )}

        {inboxError && (
          <div className="p-3 rounded border border-red-400/30 bg-red-500/10 text-red-200 flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{inboxError}</span>
          </div>
        )}

        {!loadingInbox && !inboxError && inbox.length === 0 && (
          <div className="p-6 text-center rounded border border-dashed border-border bg-surface space-y-2">
            <p className="text-sm font-semibold">No requests for this holder yet</p>
            <p className="text-xs text-text-muted">
              Search a part as Engineer and send an urgent request to see it arrive here.
            </p>
          </div>
        )}

        {inbox.length > 0 && (
          <div className="space-y-3">
            {inbox.map((item) => {
              const canReply = item.targetStatus === 'pinged' && item.requestStatus === 'open';
              return (
                <div key={item.targetId} className="p-4 rounded border border-border bg-surface space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.urgency === 'line_down' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-danger text-white">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            LINE DOWN
                          </span>
                        )}
                        <span className="font-mono text-xs text-text-muted">{item.requestId}</span>
                      </div>
                      <p className="font-bold text-base truncate">{item.partQuery}</p>
                      <p className="text-xs text-text-muted">
                        Your stock:{' '}
                        <span className="font-mono font-semibold text-text-primary">
                          {item.canonicalCode ?? item.rawName}
                        </span>{' '}
                        ({item.qty ?? 0} {item.unit ?? 'pcs'})
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold border ${
                        item.targetStatus === 'accepted'
                          ? 'bg-emerald-400/10 text-emerald-200 border-emerald-400/30'
                          : item.targetStatus === 'declined'
                            ? 'bg-red-500/10 text-red-200 border-red-400/30'
                            : item.targetStatus === 'no_response'
                              ? 'bg-surface-elevated text-text-muted border-border'
                              : 'bg-amber-400/10 text-amber-200 border-amber-400/30'
                      }`}
                    >
                      {item.targetStatus === 'accepted' && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      {item.targetStatus === 'declined' && <XCircle className="w-3.5 h-3.5" aria-hidden="true" />}
                      {item.targetStatus === 'pinged' && <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                      {item.targetStatus === 'no_response' ? 'Closed' : item.targetStatus}
                    </span>
                  </div>

                  {canReply ? (
                    <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-2 border-t border-border">
                      <div className="space-y-1">
                        <label htmlFor={`eta-${item.targetId}`} className="block text-xs font-medium text-text-muted">
                          Estimated ETA (minutes)
                        </label>
                        <input
                          id={`eta-${item.targetId}`}
                          type="number"
                          min={1}
                          max={480}
                          value={etaDrafts[item.targetId] ?? ''}
                          onChange={(e) => setEtaDrafts((prev) => ({ ...prev, [item.targetId]: e.target.value }))}
                          className="w-28 min-h-[44px] px-3 rounded border border-border bg-surface-elevated text-sm tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor={`terms-${item.targetId}`} className="block text-xs font-medium text-text-muted">
                          Dispatch terms
                        </label>
                        <select
                          id={`terms-${item.targetId}`}
                          value={termsDrafts[item.targetId] ?? 'loan_48h'}
                          onChange={(e) =>
                            setTermsDrafts((prev) => ({
                              ...prev,
                              [item.targetId]: e.target.value as DispatchTerms,
                            }))
                          }
                          className="min-h-[44px] px-2.5 rounded border border-border bg-surface-elevated text-xs font-medium"
                        >
                          {(Object.entries(DISPATCH_TERMS_LABELS) as Array<[DispatchTerms, string]>).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actionBusy === item.targetId}
                          onClick={() => void handleRespond(item, 'accept')}
                          className="min-h-[44px] px-4 rounded bg-success hover:bg-emerald-500 disabled:opacity-50 text-[#04130C] text-sm font-semibold cursor-pointer"
                        >
                          {actionBusy === item.targetId ? 'Saving…' : 'Accept & share phone'}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy === item.targetId}
                          onClick={() => void handleRespond(item, 'decline')}
                          className="min-h-[44px] px-4 rounded border border-border bg-surface-elevated hover:bg-red-500/10 hover:text-red-200 disabled:opacity-50 text-sm font-semibold cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-text-muted pt-1">
                      <Link to={`/request/${item.requestId}`} className="underline font-medium">
                        Open live request status →
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Single Item (only title required) + CSV Preview/Commit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-accent" aria-hidden="true" />
            <h2 className="text-base font-bold">Add one surplus item</h2>
          </div>
          <form onSubmit={handleAddItem} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="new-raw-name" className="block text-xs font-medium text-text-muted">
                Part name or number (required)
              </label>
              <input
                id="new-raw-name"
                type="text"
                required
                value={newRawName}
                onChange={(e) => setNewRawName(e.target.value)}
                placeholder="e.g. SKF 6205 2RSH bearing"
                className="w-full min-h-[44px] px-3 rounded border border-border bg-surface text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label htmlFor="new-qty" className="block text-xs font-medium text-text-muted">
                  Qty
                </label>
                <input
                  id="new-qty"
                  type="number"
                  min={1}
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded border border-border bg-surface text-sm tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="new-unit" className="block text-xs font-medium text-text-muted">
                  Unit
                </label>
                <input
                  id="new-unit"
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="pcs"
                  className="w-full min-h-[44px] px-3 rounded border border-border bg-surface text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="new-cond" className="block text-xs font-medium text-text-muted">
                  Condition
                </label>
                <select
                  id="new-cond"
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value as 'new' | 'used' | 'refurbished')}
                  className="w-full min-h-[44px] px-2 rounded border border-border bg-surface text-sm"
                >
                  <option value="new">New</option>
                  <option value="used">Used</option>
                  <option value="refurbished">Refurbished</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={addingItem || !newRawName.trim()}
              className="w-full min-h-[44px] rounded bg-ink hover:bg-accent-hover disabled:opacity-40 text-[#04130C] text-sm font-semibold cursor-pointer"
            >
              {addingItem ? 'Adding…' : 'Add to surplus stock'}
            </button>

            {addFeedback && (
              <p className="text-xs font-medium text-emerald-200 bg-emerald-400/10 border border-emerald-400/30 rounded px-3 py-2" role="status">
                {addFeedback}
              </p>
            )}
          </form>
        </section>

        <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Upload className="w-5 h-5 text-accent" aria-hidden="true" />
              <h2 className="text-base font-bold">Upload messy CSV</h2>
            </div>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Sample messy CSV
            </button>
          </div>
          <p className="text-xs text-text-muted">
            Any column names work (<code className="font-mono">Item Desc</code>, <code className="font-mono">Qty Avail</code>, <code className="font-mono">UOM</code>, etc.). Nothing is saved until you review the preview and click Commit.
          </p>
          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded border-2 border-dashed border-border bg-surface hover:border-accent cursor-pointer transition-colors">
            <Upload className="w-6 h-6 text-text-muted" aria-hidden="true" />
            <span className="text-sm font-semibold">
              {csvBusy ? 'Reading CSV…' : 'Choose CSV file to preview'}
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleCsvUpload(file);
                e.target.value = '';
              }}
            />
          </label>

          <div className="pt-2 border-t border-border space-y-2">
            <label htmlFor="paste-stock-lines" className="block text-xs font-medium text-text-muted">
              Or paste messy WhatsApp / Excel lines (preview before saving)
            </label>
            <textarea
              id="paste-stock-lines"
              rows={3}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={"SKF 6205 2RSH bearing, 4 pcs\nNBC 6204 rs berng, 3 nos\nपट्टा A ४२, 2"}
              className="w-full p-2.5 rounded border border-border bg-surface text-xs font-mono text-text-primary placeholder:text-text-muted"
            />
            <button
              type="button"
              disabled={csvBusy || !pastedText.trim()}
              onClick={() => void handlePastePreview()}
              className="w-full min-h-[44px] rounded border border-border bg-surface hover:bg-white/10 disabled:opacity-40 text-xs font-semibold cursor-pointer"
            >
              {csvBusy ? 'Parsing…' : 'Preview pasted lines'}
            </button>
          </div>

          {csvMessage && (
            <div
              role="status"
              className={`p-3 rounded border text-xs font-medium ${
                csvMessage.kind === 'ok'
                  ? 'bg-emerald-400/10 border-emerald-400/30 text-emerald-200'
                  : 'bg-red-500/10 border-red-400/30 text-red-200'
              }`}
            >
              {csvMessage.text}
            </div>
          )}
        </section>
      </div>

      {/* CSV Preview-then-Commit Table */}
      {csvPreview && (
        <section className="bg-surface-elevated border-2 border-accent rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">
                CSV Preview — {csvPreview.rowCount} rows detected
              </h2>
              <p className="text-xs text-text-muted">
                Columns mapped: name=<code>{csvPreview.columnsDetected.name}</code>, qty=
                <code>{csvPreview.columnsDetected.qty ?? 'default 1'}</code>, unit=
                <code>{csvPreview.columnsDetected.unit ?? 'auto'}</code>, cond=
                <code>{csvPreview.columnsDetected.condition ?? 'default new'}</code>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCsvPreview(null);
                  setCsvRows([]);
                }}
                className="min-h-[44px] px-3 rounded border border-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={csvBusy || includedCount === 0}
                onClick={() => void handleCommitCsv()}
                className="min-h-[44px] px-4 rounded bg-accent hover:bg-accent-hover disabled:opacity-40 text-[#04130C] text-xs font-semibold cursor-pointer"
              >
                {csvBusy ? 'Saving…' : `Commit ${includedCount} selected rows`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="py-2 pr-2">Keep</th>
                  <th className="py-2 pr-3">Raw text</th>
                  <th className="py-2 pr-3">Mapped part</th>
                  <th className="py-2 pr-3">Confidence</th>
                  <th className="py-2 pr-3">Qty / Unit</th>
                  <th className="py-2">Condition</th>
                </tr>
              </thead>
              <tbody>
                {csvRows.map((row) => (
                  <tr key={row.rowNumber} className="border-b border-border">
                    <td className="py-2 pr-2">
                      <input
                        type="checkbox"
                        checked={row.include}
                        aria-label={`Include row ${row.rowNumber}`}
                        onChange={(e) =>
                          setCsvRows((prev) =>
                            prev.map((r) =>
                              r.rowNumber === row.rowNumber ? { ...r, include: e.target.checked } : r
                            )
                          )
                        }
                        className="w-4 h-4 accent-amber-600"
                      />
                    </td>
                    <td className="py-2 pr-3 font-medium">
                      <div>{row.raw_name}</div>
                      {row.warning && <div className="text-[11px] text-amber-200">{row.warning}</div>}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {row.canonicalCode ?? <span className="text-text-muted">unmapped</span>}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-semibold ${
                          row.matchKind === 'exact'
                            ? 'bg-emerald-400/10 text-emerald-200 border border-emerald-400/30'
                            : row.matchKind === 'fuzzy'
                              ? 'bg-amber-400/10 text-amber-200 border border-amber-400/30'
                              : 'bg-surface text-text-muted border border-border'
                        }`}
                      >
                        {Math.round(row.confidence * 100)}%
                      </span>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">
                      {row.qty} {row.unit}
                    </td>
                    <td className="py-2">{row.condition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Stock List */}
      <section className="bg-surface-elevated border border-border rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-accent" aria-hidden="true" />
            <h2 className="text-base font-bold">Surplus Stock ({stock.length})</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pendingCount > 0 && (
              <button
                type="button"
                aria-pressed={onlyNeedsConfirm}
                onClick={() => setOnlyNeedsConfirm((prev) => !prev)}
                className={`min-h-[44px] px-3 rounded border text-xs font-semibold cursor-pointer ${
                  onlyNeedsConfirm
                    ? 'bg-accent text-[#04130C] border-accent'
                    : 'bg-amber-400/10 text-amber-200 border-amber-400/30 hover:bg-amber-400/20'
                }`}
              >
                Needs confirm ({pendingCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadStock(selectedHolderId)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded border border-border text-xs font-semibold hover:bg-surface cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {pendingCount > 0 && (
          <div className="p-3 rounded border border-amber-400/30 bg-amber-400/10 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <AlertTriangle className="w-4 h-4 text-warn-edge shrink-0" aria-hidden="true" />
              {pendingCount} item{pendingCount === 1 ? '' : 's'} need{pendingCount === 1 ? 's' : ''} confirmation. Check imported stock and items last confirmed over 7 days ago.
            </span>
          </div>
        )}

        {stockError && (
          <div className="p-3 rounded border border-red-400/30 bg-red-500/10 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{stockError}</span>
          </div>
        )}

        {loadingStock && stock.length === 0 ? (
          <div className="space-y-2 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-surface rounded border border-border" />
            ))}
          </div>
        ) : visibleStock.length === 0 ? (
          <p className="text-sm text-text-muted py-4 text-center">
            No surplus items listed yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {visibleStock.map(({ item, freshness }) => (
              <div
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        freshness === 'red' ? 'bg-danger' : freshness === 'amber' ? 'bg-accent' : 'bg-success'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-surface border border-border">
                      {item.canonicalCode ?? 'unmapped'}
                    </span>
                    <span className="text-sm font-semibold truncate">{item.rawName}</span>
                  </div>
                  <p className="text-xs text-text-muted tabular-nums">
                    {item.qty} {item.unit} · {item.condition} · source: {item.source} ·{' '}
                    {item.humanConfirmed ? 'confirmed' : 'imported'}{' '}
                    {formatAgo(item.lastConfirmedAt)}
                    {freshness !== 'green' && ' · Needs confirmation'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={confirmingId === item.id}
                  onClick={() => void handleConfirmStock(item.id)}
                  className="min-h-[44px] px-3 rounded border border-border bg-surface hover:border-success hover:text-success disabled:opacity-50 text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                >
                  {confirmingId === item.id ? 'Confirming…' : 'Confirm still in stock'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
