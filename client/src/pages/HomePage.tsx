import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Mic, MicOff, AlertTriangle, MapPin, ArrowRight } from 'lucide-react';
import { ESTATE_OPTIONS, type Estate } from '../types';

type SpeechLang = 'en-IN' | 'hi-IN' | 'mr-IN';

const SPEECH_LANGS: Array<{ code: SpeechLang; label: string }> = [
  { code: 'en-IN', label: 'EN' },
  { code: 'hi-IN', label: 'HI' },
  { code: 'mr-IN', label: 'MR' },
];

const QUICK_EXAMPLES = [
  '6205 2rs bearing',
  'SKF 6205 2RSH',
  'V-belt A 42',
  'Omron M12 PNP sensor',
  '5/2 solenoid valve 24V',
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
    if (!trimmed) return;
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

  return (
    <div className="max-w-3xl mx-auto space-y-6 pt-2 sm:pt-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          MIDC Hingna · Spare Part Rescue
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Line stopped? Find the part nearby in under a minute.
        </h1>
        <p className="text-sm sm:text-base text-text-muted">
          Search across nearby factory stores, dealers, repair shops, and closed units — messy
          names, typos, and brand variants all work.
        </p>
      </div>

      <form
        onSubmit={handleFormSubmit}
        className="bg-surface-elevated border border-border rounded-lg p-4 sm:p-6 space-y-4 shadow-xs"
      >
        {/* Big Search Input + Mic */}
        <div className="space-y-2">
          <label htmlFor="part-search" className="block text-sm font-semibold">
            What part do you need?
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-5 h-5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="part-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type part name or number (e.g. 6205 2rs bearing)"
                autoComplete="off"
                className="w-full min-h-[56px] pl-10 pr-4 rounded border border-border bg-surface text-base text-text-primary placeholder:text-text-muted"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleVoiceToggle}
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={listening}
                className={`min-h-[56px] min-w-[56px] px-4 rounded border font-medium text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  listening
                    ? 'bg-danger text-white border-danger'
                    : 'bg-surface border-border text-text-primary hover:bg-zinc-200'
                }`}
              >
                {listening ? (
                  <MicOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Mic className="w-5 h-5" aria-hidden="true" />
                )}
                <span className="sm:hidden">{listening ? 'Listening…' : 'Speak'}</span>
              </button>

              <div className="inline-flex rounded border border-border overflow-hidden bg-surface" role="group" aria-label="Voice language">
                {SPEECH_LANGS.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setSpeechLang(lang.code)}
                    aria-pressed={speechLang === lang.code}
                    className={`px-2.5 min-h-[56px] text-xs font-semibold cursor-pointer ${
                      speechLang === lang.code
                        ? 'bg-text-primary text-surface-elevated'
                        : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {voiceMessage && (
            <p className="text-xs font-medium text-text-muted bg-surface border border-border rounded px-3 py-2" role="status">
              {voiceMessage}
            </p>
          )}
        </div>

        {/* Urgency & Estate Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <button
            type="button"
            onClick={() => setLineDown((prev) => !prev)}
            aria-pressed={lineDown}
            className={`min-h-[52px] px-4 rounded border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
              lineDown
                ? 'bg-amber-50 border-accent text-text-primary'
                : 'bg-surface border-border text-text-muted'
            }`}
          >
            <span className="flex items-center gap-2 font-semibold text-sm">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 ${lineDown ? 'text-accent' : 'text-text-muted'}`}
                aria-hidden="true"
              />
              LINE DOWN
            </span>
            <span
              className={`text-xs font-bold px-2 py-1 rounded ${
                lineDown ? 'bg-accent text-white' : 'bg-zinc-200 text-text-muted'
              }`}
            >
              {lineDown ? 'ON · Urgent' : 'OFF · Normal'}
            </span>
          </button>

          <div className="flex items-center gap-2 min-h-[52px] px-3 rounded border border-border bg-surface">
            <MapPin className="w-5 h-5 text-text-muted shrink-0" aria-hidden="true" />
            <label htmlFor="estate-select" className="text-xs font-medium text-text-muted shrink-0">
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
        </div>

        <button
          type="submit"
          disabled={!query.trim()}
          className="w-full min-h-[56px] rounded bg-text-primary hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-surface-elevated font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          Find nearby stock
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </form>

      {/* Try Examples */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
          Try a common search
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setQuery(example);
                submitSearch(example);
              }}
              className="min-h-[44px] px-3 py-1.5 rounded border border-border bg-surface-elevated text-sm font-medium text-text-primary hover:border-accent hover:text-accent cursor-pointer transition-colors"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-text-muted">
        All listings, trust scores, and courier ETAs are <strong className="text-text-primary">simulated data</strong>. Contact numbers stay hidden until a holder accepts your request.
      </p>
    </div>
  );
}
