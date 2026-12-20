import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Wrench, Package, BarChart3, Info, Search, AlertTriangle } from 'lucide-react';
import { usePersona } from '../context/PersonaContext';
import { PERSONA_OPTIONS, type PersonaRole } from '../types';

const NAV_ITEMS = [
  { to: '/', label: 'Search', icon: Search, end: true },
  { to: '/holder', label: 'Holder', icon: Package, end: false },
  { to: '/admin', label: 'Admin', icon: BarChart3, end: false },
  { to: '/about', label: 'About', icon: Info, end: false },
];

export function Layout() {
  const { persona, setPersona } = usePersona();
  const navigate = useNavigate();

  function handlePersonaChange(nextRole: PersonaRole) {
    setPersona(nextRole);
    const target = PERSONA_OPTIONS.find((p) => p.id === nextRole)?.defaultPath;
    if (target) {
      navigate(target);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-text-primary">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-surface-elevated/85 backdrop-blur border-b border-border">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2 font-bold text-lg tracking-tight shrink-0"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-ink text-surface-elevated">
                <Wrench className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-display">PartRescue</span>
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-amber-400/30 bg-amber-400/10 text-amber-200 shrink-0">
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              Simulated data
            </span>
          </div>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-2">
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded text-sm font-medium transition-colors min-h-[44px] inline-flex items-center ${
                    isActive
                      ? 'bg-ink text-[#04130C]'
                      : 'text-text-muted hover:text-text-primary hover:bg-surface'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Persona Switcher (demo only — stored in localStorage) */}
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="persona-select" className="sr-only">
              Active persona
            </label>
            <span className="hidden lg:inline text-xs font-medium text-text-muted">Role:</span>
            <select
              id="persona-select"
              value={persona}
              onChange={(e) => handlePersonaChange(e.target.value as PersonaRole)}
              className="min-h-[44px] px-3 py-2 rounded border border-border bg-surface text-sm font-medium text-text-primary cursor-pointer"
            >
              {PERSONA_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mobile simulated data strip */}
        <div className="sm:hidden bg-amber-400/10 border-t border-amber-400/30 px-4 py-1 flex items-center justify-center gap-1 text-xs font-medium text-amber-200">
          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
          Simulated data · MIDC Hingna, Nagpur
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 py-6 pb-24 md:pb-8">
        <Outlet />
      </main>

      {/* Desktop Footer */}
      <footer className="relative z-10 hidden md:block border-t border-border bg-surface-elevated">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between text-xs text-text-muted">
          <span>PartRescue · Line-down spare parts rescue network (MIDC Hingna, Nagpur)</span>
          <span>All listings & metrics are fictional · Demo persona header only (no real auth)</span>
        </div>
      </footer>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface-elevated border-t border-border grid grid-cols-4"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] text-xs font-medium ${
                isActive ? 'text-accent' : 'text-text-muted'
              }`
            }
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
