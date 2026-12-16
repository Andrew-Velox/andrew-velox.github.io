'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { activitiesData } from '../data/activities';

type Item = { title: string; link?: string; rank?: string; date?: string; place?: string; note?: string };

const ease = [0.22, 1, 0.36, 1] as const;

// The rail runs straight at X beside each entry and steps out to OUT in the gaps between them.
// Half pixels keep the 1px line crisp.
const X = 7.5;
const OUT = 15.5;
const TAIL = 16; // length of the lit stretch behind the dot; the rail stays straight this far above and below each entry
const ROUND = 5; // how far each corner's curve reaches along both of its lines

/**
 * A 45° step from one x to the other, starting around `y`. Both corners are curves whose control point is the
 * corner itself, so every curve leaves and meets its straight lines at their own angle: no kinks.
 */
function step(from: number, to: number, y: number) {
  const side = Math.sign(to - from);
  const size = Math.abs(to - from);
  const k = ROUND * Math.SQRT1_2; // ROUND measured along the slant
  return (
    ` V ${y - ROUND} Q ${from} ${y} ${from + side * k} ${y + k}` +
    ` L ${to - side * k} ${y + size - k} Q ${to} ${y + size} ${to} ${y + size + ROUND}`
  );
}

/** A rail through `stops` (y positions of the entries), from a tail's length above the first, running on to `end`. */
function steppedPath(stops: number[], end?: number) {
  const corner = OUT - X + 2 * ROUND; // height of one step
  let d = `M ${X} ${stops[0] - TAIL} V ${stops[0]}`;
  for (let i = 1; i < stops.length; i++) {
    const top = stops[i - 1] + TAIL + ROUND;
    const bottom = stops[i] - TAIL - corner + ROUND;
    // Entries too close together keep a straight line rather than folding the steps into each other
    if (stops[i] - stops[i - 1] >= 2 * (TAIL + corner)) d += `${step(X, OUT, top)}${step(OUT, X, bottom)}`;
    d += ` V ${stops[i]}`;
  }
  return end === undefined ? d : `${d} V ${end}`;
}

/** One group's entries on a stepped rail, with a lit dot at the entry being read or pointed at. */
function Rail({ items }: { items: Item[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [rail, setRail] = useState<{ d: string; height: number; at: number[] } | null>(null);
  const [reading, setReading] = useState(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const [down, setDown] = useState(true); // which way the dot is heading: it leads, the lit stretch trails
  const reduceMotion = useReducedMotion();
  const active = pointed ?? reading;
  const move = reduceMotion ? { duration: 0 } : ({ duration: 0.55, ease } as const);

  // Measure where the entries sit, then draw the rail through them
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const stops = Array.from(list.querySelectorAll<HTMLElement>(':scope > li[data-entry]'), (li) => li.offsetTop + 11);
      if (!stops.length) return;
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const length = (d: string) => {
        probe.setAttribute('d', d);
        return probe.getTotalLength();
      };
      // Run on past the last entry, so the lit stretch has somewhere to go there too
      const d = steppedPath(stops, stops[stops.length - 1] + TAIL);
      setRail({ d, height: list.offsetHeight, at: stops.map((_, i) => length(steppedPath(stops.slice(0, i + 1)))) });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [items]);

  // The entry being read is the last one that has scrolled above the middle of the screen
  useEffect(() => {
    let lastY = window.scrollY;
    const update = () => {
      if (window.scrollY !== lastY) setDown(window.scrollY > lastY);
      lastY = window.scrollY;
      const entries = listRef.current?.querySelectorAll<HTMLElement>(':scope > li[data-entry]');
      if (!entries) return;
      let current = 0;
      entries.forEach((li, i) => {
        if (li.getBoundingClientRect().top < window.innerHeight * 0.55) current = i;
      });
      setReading(current);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [items]);

  return (
    <ul ref={listRef} className="relative mt-5">
      {rail && (
        <li aria-hidden className="pointer-events-none absolute inset-0 list-none">
          <svg className="absolute left-0 top-0 w-6 overflow-visible" height={rail.height} fill="none">
            <path d={rail.d} stroke="rgba(255,255,255,0.14)" strokeWidth="1" shapeRendering="geometricPrecision" />
          </svg>
          <svg className="absolute left-0 top-0 w-6 overflow-visible" height={rail.height} fill="none">
            {/* The lit stretch: one dash of the same path, slid along it with the dot */}
            <motion.path
              d={rail.d}
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray={`${TAIL} 100000`}
              initial={false}
              animate={{ strokeDashoffset: -((rail.at[active] ?? 0) - (down ? TAIL : 0)) }}
              transition={move}
            />
          </svg>
          <motion.span
            className="absolute left-0 top-0 h-[9px] w-[9px] rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.55)]"
            initial={false}
            style={{ offsetPath: `path('${rail.d}')`, offsetAnchor: 'center', offsetRotate: '0deg' }}
            animate={{ offsetDistance: `${rail.at[active] ?? 0}px` }}
            transition={move}
          />
        </li>
      )}

      {items.map((item, i) => {
        const top = /champion|finalist/i.test(item.rank ?? '');
        const label = /^\d+$/.test(item.rank ?? '') ? `#${item.rank}` : item.rank;
        const meta = [item.place, item.date, item.note].filter(Boolean).join(' · ');
        return (
          <motion.li
            key={item.title}
            data-entry=""
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse') return;
              if (i !== active) setDown(i > active);
              setPointed(i);
            }}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setPointed(null)}
            className="relative pb-10 pl-8 last:pb-0"
            initial={{ opacity: 0, y: 16, filter: 'blur(4px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            viewport={{ once: true, margin: '0px 0px -40px 0px' }}
            transition={{ duration: 0.55, delay: 0.1 + i * 0.08, ease }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h4 className="min-w-0 text-sm sm:text-base text-white/90">
                {item.link ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline-offset-4 decoration-white/30 hover:underline"
                  >
                    {item.title}
                  </a>
                ) : (
                  item.title
                )}
              </h4>
              {label && (
                <span
                  className={`shrink-0 rounded-lg border px-3 py-1 text-sm font-medium ${
                    top ? 'border-white/30 bg-white/10 text-white' : 'border-white/15 bg-white/5 text-white/80'
                  }`}
                >
                  {label}
                </span>
              )}
            </div>
            {meta && <p className="mt-1 text-xs text-white/40">{meta}</p>}
          </motion.li>
        );
      })}
    </ul>
  );
}

export default function ActivitiesTimeline() {
  return (
    <div className="mt-4 space-y-8">
      {activitiesData
        // Skip placeholder-only groups (no rank/date on any item)
        .filter((g) => g.items.some((it) => 'rank' in it || 'date' in it))
        .map((group) => (
          <div key={group.section}>
            <motion.h3
              className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/40"
              initial={{ opacity: 0, x: -12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: '0px 0px -40px 0px' }}
              transition={{ duration: 0.5, ease }}
            >
              {group.section}
            </motion.h3>

            <Rail items={group.items} />
          </div>
        ))}
    </div>
  );
}
