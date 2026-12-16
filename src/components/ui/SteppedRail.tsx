'use client';

// The stepped rail of a timeline: the line, a lit stretch on it, and which entry that stretch is at.
// Used by the activities timeline and the GitHub activity feed.

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

// The rail runs straight at X beside each entry and steps out to OUT in the gaps between them.
// Half pixels keep the 1px line crisp.
const X = 7.5;
const OUT = 15.5;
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

/**
 * A rail through `stops` (y positions of the entries), from a tail's length above the first, running on to `end`.
 * It stays straight for `tail` above and below each entry.
 */
function steppedPath(stops: number[], tail: number, end?: number) {
  const corner = OUT - X + 2 * ROUND; // height of one step
  let d = `M ${X} ${stops[0] - tail} V ${stops[0]}`;
  for (let i = 1; i < stops.length; i++) {
    const top = stops[i - 1] + tail + ROUND;
    const bottom = stops[i] - tail - corner + ROUND;
    // Entries too close together keep a straight line rather than folding the steps into each other
    if (stops[i] - stops[i - 1] >= 2 * (tail + corner)) d += `${step(X, OUT, top)}${step(OUT, X, bottom)}`;
    d += ` V ${stops[i]}`;
  }
  return end === undefined ? d : `${d} V ${end}`;
}

const ENTRIES = ':scope > li[data-entry]';

/**
 * Follows the entries (`<li data-entry>`) of a list. An entry's stop is the middle of its `[data-node]`,
 * or the middle of its first text line when it has none.
 *
 * `tail` is the length of the lit stretch. `count` redraws the rail when entries come or go.
 */
export function useSteppedRail(tail: number, count: number) {
  const listRef = useRef<HTMLUListElement>(null);
  const [rail, setRail] = useState<{ d: string; height: number; at: number[] } | null>(null);
  const [reading, setReading] = useState(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const [down, setDown] = useState(true); // which way it is heading: the entry leads, the lit stretch trails
  const reduceMotion = useReducedMotion();
  const active = pointed ?? reading;
  const move = reduceMotion ? { duration: 0 } : ({ duration: 0.55, ease: [0.22, 1, 0.36, 1] } as const);

  // Measure where the entries sit, then draw the rail through them
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const stops = Array.from(list.querySelectorAll<HTMLElement>(ENTRIES), (li) => {
        const node = li.querySelector<HTMLElement>('[data-node]');
        return li.offsetTop + (node ? node.offsetTop + node.offsetHeight / 2 : 11);
      });
      if (!stops.length) return;
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const length = (d: string) => {
        probe.setAttribute('d', d);
        return probe.getTotalLength();
      };
      // Run on past the last entry, so the lit stretch has somewhere to go there too
      const d = steppedPath(stops, tail, stops[stops.length - 1] + tail);
      setRail({ d, height: list.offsetHeight, at: stops.map((_, i) => length(steppedPath(stops.slice(0, i + 1), tail))) });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [tail, count]);

  // The entry being read is the last one that has scrolled above the middle of the screen
  useEffect(() => {
    let lastY = window.scrollY;
    const update = () => {
      if (window.scrollY !== lastY) setDown(window.scrollY > lastY);
      lastY = window.scrollY;
      let current = 0;
      listRef.current?.querySelectorAll<HTMLElement>(ENTRIES).forEach((li, i) => {
        if (li.getBoundingClientRect().top < window.innerHeight * 0.55) current = i;
      });
      setReading(current);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [count]);

  /** Spread onto each entry: a mouse over it takes the light there */
  const entry = (i: number) => ({
    'data-entry': '',
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (i !== active) setDown(i > active);
      setPointed(i);
    },
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && setPointed(null),
  });

  return { listRef, rail, active, down, move, tail, entry };
}

/** The line and its lit stretch. `left` places the rail's straight part (x = X) against the list's left edge. */
export function RailLines({ rail, active, down, move, tail, left = 0 }: ReturnType<typeof useSteppedRail> & { left?: number }) {
  if (!rail) return null;
  return (
    <svg className="absolute top-0 w-6 overflow-visible" style={{ left }} height={rail.height} fill="none">
      <path d={rail.d} stroke="rgba(255,255,255,0.14)" strokeWidth="1" shapeRendering="geometricPrecision" />
      {/* The lit stretch: one dash of the same path, slid along it */}
      <motion.path
        d={rail.d}
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray={`${tail} 100000`}
        initial={false}
        animate={{ strokeDashoffset: -((rail.at[active] ?? 0) - (down ? tail : 0)) }}
        transition={move}
      />
    </svg>
  );
}

/** The straight part of the rail sits this far from the left of its drawing */
export const RAIL_X = X;
