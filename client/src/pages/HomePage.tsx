import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CircleDot,
  Cylinder,
  Infinity as InfinityIcon,
  MapPin,
  Mic,
  MicOff,
  Radar,
  Search,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { ESTATE_OPTIONS, type Estate } from '../types';
import { RescueStack } from '../components/RescueStack';

const HeroScene = lazy(() => import('../components/HeroScene'));

type SpeechLang = 'en-IN' | 'hi-IN' | 'mr-IN';

const SPEECH_LANGS: Array<{ code: SpeechLang; label: string }> = [
  { code: 'en-IN', label: 'EN' },
  { code: 'hi-IN', label: 'HI' },
  { code: 'mr-IN', label: 'MR' },
];

const PART_TYPE_TILES: Array<{
  label: string;
  query: string;
  icon: LucideIcon;
}> = [
  { label: 'Bearings', query: '6205 2rs bearing', icon: CircleDot },
  { label: 'Belts', query: 'V-belt A 42', icon: InfinityIcon },
  { label: 'Sensors', query: 'Omron M12 PNP sensor', icon: Radar },
  { label: 'Valves', query: '5/2 solenoid valve 24V', icon: Cylinder },
  { label: 'Motors', query: '2 HP 3 phase motor', icon: Zap },
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function HomePage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [estate, setEstate] = useState<Estate>('Hingna');
  const [lineDown, setLineDown] = useState(true);
  const [speechLang, setSpeechLang] = useState<SpeechLang>('en-IN');
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  function submitSearch(rawQuery: string) {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setSearchError('Enter a part name or number to search.');
      return;
    }
    setSearchError(null);
    const selected = ESTATE_OPTIONS.find((e) => e.id === estate) ?? ESTATE_OPTIONS[0];
    const params = new URLSearchParams({
      q: trimmed,
      estate: selected.id,
      lat: String(selected.lat),
      lng: String(selected.lng),
      urgency: lineDown ? 'line_down' : 'normal',
    });
    navigate(`/results?${params.toString()}`);
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    submitSearch(query);
  }

  function handleVoiceToggle() {
    setVoiceMessage(null);

    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceMessage("Voice input isn't supported in this browser — type the part instead.");
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = speechLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
        if (transcript) {
          setQuery(transcript);
          setSearchError(null);
          setVoiceMessage(`Heard (${speechLang}): "${transcript}"`);
        } else {
          setVoiceMessage("Didn't catch that — type the part instead.");
        }
      };

      recognition.onerror = () => {
        setListening(false);
        setVoiceMessage('Voice input could not start (mic blocked or offline) — type instead.');
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceMessage('Voice input unavailable — type the part instead.');
    }
  }

  function handleCardPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rx: Number((-ny * 3).toFixed(2)),
      ry: Number((nx * 3).toFixed(2)),
    });
  }

  function handleCardPointerLeave() {
    setTilt({ rx: 0, ry: 0 });
  }

  return (
    <>
      {/* Fixed Full-Screen Stage */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundColor: '#050807',
          backgroundImage:
            'radial-gradient(ellipse 80% 55% at 50% 100%, rgba(44,232,154,0.28), transparent 70%), linear-gradient(to right, rgba(44,232,154,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(44,232,154,0.07) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 56px 56px, 56px 56px',
        }}
      >
        <Suspense fallback={null}>
          <HeroScene lineDown={lineDown} />
        </Suspense>
        <div
          className={`absolute inset-0 bg-danger/25 transition-opacity duration-700 motion-reduce:transition-none ${
            lineDown ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Page Content */}
      <div className="relative z-10 max-w-6xl mx-auto space-y-10 pt-2 sm:pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Hero Copy + Search Card */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            <div className="space-y-3">
              <p className="font-mono text-xs font-medium uppercase tracking-wider text-ink">
                MIDC Hingna · Spare Part Rescue
              </p>
              <h1 className="font-display text-white font-extrabold text-3xl sm:text-4xl lg:text-5xl tracking-tight leading-[1.08]">
                Line stopped? Find the part nearby in under a minute.
              </h1>
              <p className="text-sm sm:text-base text-zinc-300 max-w-xl">
                Search across nearby factory stores, dealers, repair shops, and closed units —
                messy names, typos, and brand variants all work.
              </p>
            </div>

            {/* Tilting Search Card Wrapper */}
            <div
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              style={{
                transform: `perspective(1400px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
              className="transition-transform duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none"
            >
              <form
                onSubmit={handleFormSubmit}
                noValidate
                className={`bg-surface-elevated border rounded-xl overflow-hidden transition-shadow duration-300 motion-reduce:transition-none ${
                  lineDown
                    ? 'border-danger/60 shadow-[0_0_40px_rgba(217,45,45,0.28)]'
                    : 'border-border shadow-lg'
                }`}
              >
                {/* Full-width LINE DOWN Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={lineDown}
                  onClick={() => setLineDown((prev) => !prev)}
                  className={`w-full min-h-[56px] px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-left cursor-pointer transition-colors motion-reduce:transition-none ${
                    lineDown
                      ? 'bg-danger hover:bg-danger-hover text-white'
                      : 'bg-surface hover:bg-white/5 text-text-primary border-b border-border'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        lineDown ? 'text-white' : 'text-text-muted'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="font-display font-bold text-sm block">
                        {lineDown ? 'Line down' : 'Line running'}
                      </span>
                      <span
                        className={`text-xs block ${
                          lineDown ? 'text-white/90' : 'text-text-muted'
                        }`}
                      >
                        {lineDown
                          ? 'Ranked by speed. The top 3 holders get pinged at once.'
                          : 'Standard priority. Switch on if production is halted.'}
                      </span>
                    </div>
                  </div>

                  {/* Animated Toggle Knob */}
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 motion-reduce:transition-none ${
                      lineDown ? 'bg-black/30' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${
                        lineDown ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                {lineDown && <div className="h-2 hazard-tape" aria-hidden="true" />}

                <div className="p-4 sm:p-6 space-y-4">
                  {/* Search Input + Mic */}
                  <div className="space-y-2">
                    <label htmlFor="part-search" className="font-display block text-sm font-bold">
                      What part do you need?
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search
                          className="w-5 h-5 text-ink absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="part-search"
                          type="text"
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            if (searchError && e.target.value.trim()) {
                              setSearchError(null);
                            }
                          }}
                          aria-invalid={searchError ? 'true' : undefined}
                          aria-describedby={searchError ? 'part-search-error' : undefined}
                          placeholder="Type part name or number (e.g. 6205 2rs bearing)"
                          autoComplete="off"
                          className="w-full min-h-[60px] pl-11 pr-4 rounded border-2 border-ink bg-surface text-lg text-text-primary placeholder:text-text-muted"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleVoiceToggle}
                          aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                          aria-pressed={listening}
                          className={`min-h-[60px] min-w-[56px] px-4 rounded border font-medium text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                            listening
                              ? 'bg-danger text-white border-danger'
                              : 'bg-surface border-border text-text-primary hover:bg-white/10'
                          }`}
                        >
                          {listening ? (
                            <MicOff className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <Mic className="w-5 h-5" aria-hidden="true" />
                          )}
                          <span className="sm:hidden">{listening ? 'Listening…' : 'Speak'}</span>
                        </button>

                        <div
                          className="inline-flex rounded border border-border overflow-hidden bg-surface"
                          role="group"
                          aria-label="Voice language"
                        >
                          {SPEECH_LANGS.map((lang) => (
                            <button
                              key={lang.code}
                              type="button"
                              onClick={() => setSpeechLang(lang.code)}
                              aria-pressed={speechLang === lang.code}
                              className={`px-2.5 min-h-[60px] text-xs font-semibold cursor-pointer ${
                                speechLang === lang.code
                                  ? 'bg-ink text-surface-elevated'
                                  : 'text-text-muted hover:text-text-primary'
                              }`}
                            >
                              {lang.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {searchError && (
                      <p
                        id="part-search-error"
                        role="alert"
                        className="text-xs font-semibold text-red-200 bg-red-500/10 border border-red-400/30 rounded px-3 py-2"
                      >
                        {searchError}
                      </p>
                    )}

                    {voiceMessage && (
                      <p
                        className="text-xs font-medium text-text-muted bg-surface border border-border rounded px-3 py-2"
                        role="status"
                      >
                        {voiceMessage}
                      </p>
                    )}
                  </div>

                  {/* Location Estate Select */}
                  <div className="flex items-center gap-2 min-h-[52px] px-3 rounded border border-border bg-surface">
                    <MapPin className="w-5 h-5 text-text-muted shrink-0" aria-hidden="true" />
                    <label
                      htmlFor="estate-select"
                      className="text-xs font-medium text-text-muted shrink-0"
                    >
                      Location:
                    </label>
                    <select
                      id="estate-select"
                      value={estate}
                      onChange={(e) => setEstate(e.target.value as Estate)}
                      className="w-full min-h-[44px] bg-transparent text-sm font-semibold text-text-primary cursor-pointer"
                    >
                      {ESTATE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[56px] rounded bg-ink hover:bg-accent-hover text-[#04130C] font-display font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors motion-reduce:transition-none"
                  >
                    Find nearby stock
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Right: 3D Rescue Stack (Desktop) */}
          <div className="hidden lg:block lg:col-span-5">
            <RescueStack />
          </div>
        </div>

        {/* Search by part type (5 tiles) */}
        <section aria-labelledby="part-types-heading" className="space-y-3">
          <h2
            id="part-types-heading"
            className="font-display text-xs font-bold text-text-muted uppercase tracking-wider"
          >
            Search by part type
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {PART_TYPE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.label}
                  type="button"
                  onClick={() => {
                    setQuery(tile.query);
                    submitSearch(tile.query);
                  }}
                  className="min-h-[44px] p-4 rounded-lg border border-border bg-surface-elevated/90 hover:border-ink/60 hover:-translate-y-1 motion-reduce:hover:translate-y-0 transition-all duration-200 motion-reduce:transition-none text-left space-y-2.5 cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full bg-ink/15 border border-ink/40 text-ink inline-flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-display font-bold text-sm text-text-primary">
                      {tile.label}
                    </p>
                    <p className="font-mono text-xs text-text-muted truncate">{tile.query}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <p className="text-xs text-text-muted">
          All listings, trust scores, and courier ETAs are{' '}
          <strong className="text-text-primary">simulated data</strong>. Contact numbers stay
          hidden until a holder accepts your request.
        </p>
      </div>
    </>
  );
}
