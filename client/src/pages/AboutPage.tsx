import { CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';

const CONSTRAINTS = [
  {
    constraint: 'Works with imperfect data',
    feature:
      'Deterministic normalize/parseBearing matcher handles typos ("berng", "vlv"), brand aliases (SKF, FAG, NBC, NSK, NTN, Timken, local), mixed units (pcs/nos/each), and messy CSV uploads with preview-then-commit confidence scores.',
  },
  {
    constraint: 'Urgency (minutes to first quote)',
    feature:
      'LINE DOWN toggle weights ETA and response time higher, fans out requests to the top 3 distinct holders simultaneously, and tracks a live "minutes to first quote" timer.',
  },
  {
    constraint: 'Start small',
    feature:
      'Built for a single industrial estate first (5 to 15 holders in MIDC Hingna) with zero GPS dependency and an estate selector ready for expansion.',
  },
  {
    constraint: 'Trust and privacy',
    feature:
      'Holders list surplus stock only. Contact phone numbers stay masked across search and non-winning targets — revealed only after a holder accepts.',
  },
  {
    constraint: 'Measurable impact',
    feature:
      'Admin dashboard tracks minutes to first quote, request-to-part time, hidden-stock hit rate, response rate, downtime hours saved, and an adjustable ₹/hour assumption slider.',
  },
];

const PILOT_PHASES = [
  {
    step: '1. Pilot (Hingna)',
    detail: 'Onboard 5 to 15 holders inside MIDC Hingna (factory stores, dealers, repair shops, closed units) with one-tap stock confirmation.',
  },
  {
    step: '2. Expand to Butibori',
    detail: 'Add heavy-industry surplus stores along MIDC Butibori (~20 km south) for cross-estate backup on critical bearings and motors.',
  },
  {
    step: '3. Add MIHAN & Kalmeshwar',
    detail: 'Connect logistics depots in MIHAN and agro/electrical units in Kalmeshwar using the same deterministic matcher and cluster-risk watchlist.',
  },
];

export function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-surface-elevated border border-border rounded-lg p-6 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">About PartRescue</p>
        <h1 className="text-2xl font-bold tracking-tight">
          A line-down spare parts rescue network for MIDC Hingna, Nagpur
        </h1>
        <p className="text-sm text-text-muted">
          When a factory line stops over a missing bearing, belt, sensor, or valve, the same part
          often sits idle minutes away. PartRescue helps maintenance engineers locate it safely in
          under a minute.
        </p>
      </div>

      <section className="bg-surface-elevated border border-border rounded-lg p-6 space-y-4">
        <h2 className="text-base font-bold">How the 5 constraints map to features</h2>
        <div className="space-y-3">
          {CONSTRAINTS.map((item) => (
            <div key={item.constraint} className="flex items-start gap-3 p-3 rounded border border-border bg-surface">
              <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-sm font-bold">{item.constraint}</p>
                <p className="text-xs text-text-muted">{item.feature}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface-elevated border border-border rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-accent" aria-hidden="true" />
          <h2 className="text-base font-bold">Pilot plan</h2>
        </div>
        <div className="space-y-3">
          {PILOT_PHASES.map((phase) => (
            <div key={phase.step} className="p-3 rounded border border-border bg-surface space-y-1">
              <p className="text-sm font-bold">{phase.step}</p>
              <p className="text-xs text-text-muted">{phase.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="p-4 rounded-lg border border-amber-400/30 bg-amber-400/10 text-amber-200 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-warn-edge shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 text-xs">
          <p className="font-bold">Demo limitations</p>
          <p>
            All 18 holders, 60 stock rows, phone numbers, trust scores, and courier ETAs are
            fictional simulated data. The persona switcher uses a demo{' '}
            <code className="font-mono">X-Persona-Id</code> header and is not real authentication.
            Optional AI explanations are off by default unless{' '}
            <code className="font-mono">ANTHROPIC_API_KEY</code> is set; part identity is always
            decided deterministically.
          </p>
        </div>
      </section>
    </div>
  );
}
