'use client';

// A hand-drawn note with an arrow, pointing at something you can play with. It draws itself on the first time it is
// in view, stays a few seconds and fades. Purely a pointer: it floats over the page and takes no clicks or space.
import { useEffect, useRef, useState } from 'react';
import { HINTS_ENABLED, HINT_DONE, HINT_HIDE, claimShowing, isTried, type HintId } from '../../lib/hints';

type Direction = 'down-left' | 'up-left' | 'down-right' | 'up-right';

// The arrow is drawn pointing down and to the left; the other directions are mirror images of it
const FLIP: Record<Direction, string> = {
  'down-left': '',
  'up-left': 'scale(1 -1)',
  'down-right': 'scale(-1 1)',
  'up-right': 'scale(-1 -1)',
};

export default function DoodleHint(props: Parameters<typeof Hint>[0]) {
  return HINTS_ENABLED ? <Hint {...props} /> : null;
}

function Hint({
  id,
  children,
  point = 'down-left',
  className = '',
  delay = 700,
  hold = 6500,
}: {
  id: HintId;
  children: string;
  /** which way the arrow points, from the note to the thing */
  point?: Direction;
  /** where it sits: an absolute position inside the thing's (relative) box */
  className?: string;
  /** wait this long once in view before drawing on */
  delay?: number;
  /** how long it stays */
  hold?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<'waiting' | 'shown' | 'gone'>('waiting');

  useEffect(() => {
    if (isTried(id)) return setState('gone');
    const el = ref.current;
    if (!el) return;

    let showTimer = 0;
    let hideTimer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(showTimer);
        if (!entry.isIntersecting) return;
        showTimer = window.setTimeout(() => {
          observer.disconnect();
          if (!claimShowing(id)) return setState('gone');
          setState('shown');
          hideTimer = window.setTimeout(() => setState('gone'), hold);
        }, delay);
      },
      { threshold: 0.9 },
    );
    observer.observe(el);

    const onDone = (e: Event) => {
      if ((e as CustomEvent<HintId>).detail === id) setState('gone');
    };
    window.addEventListener(HINT_DONE, onDone);
    window.addEventListener(HINT_HIDE, onDone);

    return () => {
      observer.disconnect();
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
      window.removeEventListener(HINT_DONE, onDone);
      window.removeEventListener(HINT_HIDE, onDone);
    };
  }, [id, delay, hold]);

  const right = point.endsWith('right');
  const down = point.startsWith('down');
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-state={state}
      className={`doodle-hint pointer-events-none absolute z-30 flex select-none gap-1 text-white/90 [filter:drop-shadow(0_1px_3px_rgb(0_0_0/0.5))] ${right ? 'flex-row-reverse' : ''} ${down ? 'items-start' : 'items-end'} ${className}`}
    >
      <svg viewBox="0 0 48 40" className="h-8 w-10 shrink-0 overflow-visible" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <g transform={FLIP[point]} style={{ transformOrigin: '24px 20px' }}>
          <path pathLength={1} d="M44 5C35 3 24 7 18 16S10 30 6 35" />
          <path pathLength={1} className="doodle-head" d="M5 25.5 6 35 15 31" />
        </g>
      </svg>
      <span className={`doodle-note whitespace-nowrap font-serif text-[15px] italic sm:text-lg ${down ? '-mt-2' : '-mb-2'}`}>{children}</span>
    </span>
  );
}
