'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Trophy } from 'lucide-react';
import { RailLines, useSteppedRail } from './ui/SteppedRail';
import { activitiesData } from '../data/activities';

type Item = { title: string; link?: string; rank?: string; date?: string; place?: string; note?: string };

const ease = [0.22, 1, 0.36, 1] as const;
const TAIL = 16; // length of the lit stretch behind the dot

/**
 * The result of an entry. A place in a contest reads as a number (the # is quieter than the figure), a win gets a gold
 * trophy and a shortlist a blue medal, so the best results stand out from the list without shouting.
 */
function RankBadge({ rank }: { rank: string }) {
  const place = /^\d+$/.test(rank);
  const win = /champion/i.test(rank);
  const tone = win
    ? 'border-amber-300/30 bg-amber-300/[0.08] text-amber-200 shadow-[inset_0_1px_0_rgba(252,211,77,0.18)]'
    : place
      ? 'border-white/10 bg-white/[0.04] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
      : 'border-sky-300/25 bg-sky-300/[0.07] text-sky-200 shadow-[inset_0_1px_0_rgba(125,211,252,0.16)]';
  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] leading-none ${tone} ${
        place ? 'font-mono tabular-nums' : 'font-medium'
      }`}
    >
      {win && <Trophy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />}
      {!win && !place && <Award className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />}
      {place ? (
        <>
          <span className="text-white/40">#</span>
          {rank}
        </>
      ) : (
        rank
      )}
    </span>
  );
}

/** One group's entries on a stepped rail, with a lit dot at the entry being read or pointed at. */
function Rail({ items }: { items: Item[] }) {
  const track = useSteppedRail(TAIL, items.length);
  const { listRef, rail, active, move, entry } = track;
  // The entries start hidden and fade in on scroll, so there is nothing to see until the page is interactive
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <ul ref={listRef} className={`relative mt-5 ${ready ? '' : 'skeleton-rows'}`}>
      {rail && (
        <li aria-hidden className="pointer-events-none absolute inset-0 list-none">
          <RailLines {...track} />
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
        const meta = [item.place, item.date, item.note].filter(Boolean).join(' · ');
        return (
          <motion.li
            key={item.title}
            {...entry(i)}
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
              {item.rank && <RankBadge rank={item.rank} />}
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
