'use client';

import { useEffect, useRef, useState } from 'react';
import IconTabs from './ui/IconTabs';
import { AppWindow, Bot, BrainCircuit, Code, Database, FileSearch, LayoutGrid, Radio, Server, Webhook, Wrench } from 'lucide-react';

export type SkillGroup = {
  title: string;
  items: { label: string; icon?: React.ReactNode; color?: string }[];
};

const CATEGORY_ICONS: Record<string, typeof Code> = {
  All: LayoutGrid,
  Languages: Code,
  Frontend: AppWindow,
  Backend: Server,
  Database,
  AI: BrainCircuit,
  Tools: Wrench,
};

// Line icons for the skills that have no brand mark
const FALLBACK_ICONS: Record<string, React.ReactNode> = {
  'REST APIs': <Webhook />,
  WebSockets: <Radio />,
  'Vector DB': <Database />,
  RAG: <FileSearch />,
  LLMs: <Bot />,
};

// Outer to inner. `speed` is in degrees per second; neighbours turn opposite ways.
// `smallSize` spreads the inner rings out on phones, where a short arc would crowd the tiles.
const RINGS = [
  { name: 'outer', groups: ['Languages', 'Frontend'], size: 1, smallSize: 1, speed: 3.5 },
  { name: 'middle', groups: ['Backend', 'Database'], size: 0.72, smallSize: 0.73, speed: -4.5 },
  { name: 'inner', groups: ['AI', 'Tools'], size: 0.44, smallSize: 0.46, speed: 6 },
];

/**
 * Skills travelling along three half rings. A skill leaving one end of its arc comes back in at the other.
 * Picking a category lights up its skills, dims the rest and names them underneath.
 */
export default function SkillRing({ groups }: { groups: SkillGroup[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const elapsed = useRef(0);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<{ label: string; group: string } | null>(null);
  const paused = useRef(false);
  paused.current = active !== null;
  const [category, setCategory] = useState<string | null>(null);
  const picked = groups.find((g) => g.title === category);

  const rings = RINGS.map((ring) => ({
    ...ring,
    skills: groups.filter((g) => ring.groups.includes(g.title)).flatMap((g) => g.items.map((it) => ({ ...it, group: g.title }))),
  }));
  const total = rings.reduce((n, r) => n + r.skills.length, 0);

  const small = width < 560;
  const tile = !small ? 52 : width < 330 ? 26 : 30;
  const sizeOf = (ring: (typeof RINGS)[number]) => (small ? ring.smallSize : ring.size);
  const radius = Math.max(0, Math.min(340, (width - tile) / 2));
  const height = radius + tile;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !width) return;

    const place = () => {
      let index = 0;
      for (const ring of rings) {
        const r = radius * sizeOf(ring);
        ring.skills.forEach((skill, i) => {
          const el = tiles.current[index++];
          if (!el) return;
          const start = ((i + 0.5) * 180) / ring.skills.length;
          const angle = (((start + elapsed.current * ring.speed) % 180) + 180) % 180;
          const rad = (angle * Math.PI) / 180;
          const x = width / 2 - r * Math.cos(rad) - tile / 2;
          const y = height - tile / 2 - r * Math.sin(rad) - tile / 2;
          el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
          // Fade out at the ends, so the jump to the other side is never seen
          const fade = Math.min(1, Math.min(angle, 180 - angle) / 10);
          el.style.opacity = (category && skill.group !== category ? fade * 0.18 : fade).toFixed(2);
          el.style.pointerEvents = fade < 0.5 ? 'none' : 'auto';
        });
      }
    };
    place();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last && !paused.current) elapsed.current += Math.min(0.05, (now - last) / 1000);
      last = now;
      place();
      frame = requestAnimationFrame(tick);
    };
    // Only turn while on screen
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    io.observe(box);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
    // `rings` is rebuilt every render from `groups`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, radius, height, tile, groups, category]);

  let index = 0;

  return (
    <div>
      <IconTabs<string | null>
        id="skill-category-pill"
        label="Skill category"
        className="mx-auto mb-6"
        tabs={[null, ...groups.map((g) => g.title)].map((title) => ({
          value: title,
          label: title ?? 'All',
          icon: CATEGORY_ICONS[title ?? 'All'] ?? Code,
        }))}
        value={category}
        onChange={setCategory}
      />

      <div ref={boxRef} className="relative w-full select-none" style={{ height: width ? height : 240 }}>
        {/* Three empty arcs until the box has been measured */}
        {width === 0 && (
          <svg aria-hidden className="skeleton-pulse pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 240" preserveAspectRatio="xMidYMax meet" fill="none" stroke="rgba(255,255,255,0.08)">
            {[180, 135, 90].map((r) => (
              <path key={r} d={`M ${200 - r} 220 A ${r} ${r} 0 0 1 ${200 + r} 220`} strokeWidth="26" strokeLinecap="round" strokeDasharray="26 42" />
            ))}
          </svg>
        )}

        {/* The arcs the skills ride on */}
        {width > 0 && (
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
            {RINGS.map((ring) => {
              const r = radius * sizeOf(ring);
              const base = height - tile / 2;
              return <path key={ring.name} d={`M ${width / 2 - r} ${base} A ${r} ${r} 0 0 1 ${width / 2 + r} ${base}`} stroke="rgba(255,255,255,0.1)" />;
            })}
          </svg>
        )}

        {rings.map((ring) =>
          ring.skills.map((skill) => {
            const i = index++;
            const on = active?.label === skill.label;
            return (
              <button
                key={skill.label}
                ref={(el) => {
                  tiles.current[i] = el;
                }}
                type="button"
                aria-label={`${skill.label}, ${skill.group}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(skill)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
                onClick={() => setActive(skill)}
                onFocus={() => setActive(skill)}
                onBlur={() => setActive(null)}
                className={`absolute left-0 top-0 flex items-center justify-center rounded-[10px] border bg-[#1a1a1c] opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500 [&_svg]:h-[45%] [&_svg]:w-[45%] ${
                  on ? 'border-white/60 bg-[#2a2a2d]' : 'border-white/15'
                }`}
                style={{ width: tile, height: tile, color: skill.color ?? '#e5e5e7' }}
              >
                {skill.icon ?? FALLBACK_ICONS[skill.label] ?? <span className="text-xs font-semibold">{skill.label.slice(0, 2)}</span>}
              </button>
            );
          })
        )}

        {/* Hub: names whatever is pointed at */}
        {width > 0 && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center justify-end pb-2 text-center"
            style={{ width: Math.max(96, 2 * radius * sizeOf(RINGS[2]) - tile - 8) }}
          >
            <span className="font-serif text-lg leading-tight text-white sm:text-3xl">{active?.label ?? picked?.items.length ?? total}</span>
            <span className="text-[11px] leading-tight text-white/45 sm:text-sm">{active?.group ?? category ?? 'skills'}</span>
          </div>
        )}
      </div>

      {/* The picked category, spelled out */}
      {picked && (
        <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-label={`${picked.title} skills`}>
          {picked.items.map((it) => (
            <li key={it.label} className="flex items-center gap-2 rounded-md bg-white/[0.06] px-3 py-1.5 text-sm text-white/85">
              <span aria-hidden className="[&_svg]:h-4 [&_svg]:w-4" style={{ color: it.color ?? '#e5e5e7' }}>
                {it.icon ?? FALLBACK_ICONS[it.label]}
              </span>
              {it.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
