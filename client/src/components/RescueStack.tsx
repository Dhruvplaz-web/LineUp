import { useEffect, useState } from 'react';

interface StackLayer {
  title: string;
  note: string;
}

const LAYERS: StackLayer[] = [
  { title: 'Find the part', note: 'Typos and brand variants handled' },
  { title: 'Check swap safety', note: '2RS vs ZZ flagged before you fit' },
  { title: 'Ping the top 3', note: 'Nearest holders, all at once' },
  { title: 'First accept wins', note: 'Phone revealed only then' },
];

export function RescueStack() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || paused) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % LAYERS.length);
    }, 2200);

    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div className="relative h-[440px] [perspective:1400px]">
      <ol
        aria-label="How a rescue works"
        onMouseLeave={() => setPaused(false)}
        className="group absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[320px] h-[150px] [--gap:62px] hover:[--gap:86px] [transform-style:preserve-3d]"
        style={{
          transform: 'rotateX(58deg) rotateZ(-38deg)',
        }}
      >
        {LAYERS.map((layer, idx) => {
          const i = LAYERS.length - 1 - idx;
          const isActive = idx === activeIndex;

          return (
            <li
              key={layer.title}
              tabIndex={0}
              onMouseEnter={() => {
                setActiveIndex(idx);
                setPaused(true);
              }}
              onFocus={() => {
                setActiveIndex(idx);
                setPaused(true);
              }}
              onBlur={() => setPaused(false)}
              style={{
                ['--i' as string]: i,
                transform: 'translateZ(calc(var(--i) * var(--gap)))',
              }}
              className={`absolute inset-0 rounded-lg border p-4 flex flex-col justify-between backdrop-blur-sm transition-all duration-300 motion-reduce:transition-none cursor-pointer focus:outline-none ${
                isActive
                  ? 'border-ink/80 bg-ink/15 shadow-[0_0_28px_rgba(44,232,154,0.28)]'
                  : 'border-white/15 bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-medium px-1.5 py-0.5 rounded border ${
                    isActive
                      ? 'border-ink/60 text-ink bg-ink/10'
                      : 'border-white/15 text-zinc-300 bg-white/[0.04]'
                  }`}
                >
                  0{idx + 1}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    isActive ? 'bg-ink shadow-[0_0_8px_#2CE89A]' : 'bg-white/25'
                  }`}
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-0.5">
                <p className="font-display text-base font-bold text-white leading-tight">
                  {layer.title}
                </p>
                <p className="text-xs text-zinc-300">{layer.note}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
