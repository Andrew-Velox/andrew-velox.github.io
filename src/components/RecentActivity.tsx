'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  CircleDot,
  Eye,
  GitBranch,
  GitCommitHorizontal,
  GitFork,
  GitMerge,
  GitPullRequest,
  MessageSquare,
  Star,
} from 'lucide-react';
import type { ActivityItem, ActivityKind } from '../lib/github';
import PanelHeading from './PanelHeading';
import { RAIL_X, RailLines, useSteppedRail } from './ui/SteppedRail';

const ICONS: Record<ActivityKind, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  push: GitCommitHorizontal,
  pr: GitPullRequest,
  merge: GitMerge,
  star: Star,
  fork: GitFork,
  comment: MessageSquare,
  issue: CircleDot,
  review: Eye,
  create: GitBranch,
};

function timeAgo(iso: string, now: number) {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  const units: [number, string][] = [
    [60 * 60 * 24 * 30, 'month'],
    [60 * 60 * 24, 'day'],
    [60 * 60, 'hour'],
    [60, 'minute'],
  ];
  for (const [secs, name] of units) {
    if (s >= secs) {
      const n = Math.floor(s / secs);
      return `${n} ${name}${n === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
}

export default function RecentActivity({ items }: { items: ActivityItem[] }) {
  // "x hours ago" is computed in the browser (from the event's real timestamp), so it
  // is right at the moment of viewing. Until then, show the date to match server HTML.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  // The lit stretch has to reach past the icon circle (16px radius) to show
  const track = useSteppedRail(28, items.length);
  const { listRef, active, entry } = track;

  return (
    <div>
      <PanelHeading icon={Activity}>Recent Activity</PanelHeading>

      <ul ref={listRef} className="relative ml-3 mt-5 sm:ml-4 sm:mt-6">
        <li aria-hidden className="pointer-events-none absolute inset-0 list-none">
          <RailLines {...track} left={-RAIL_X} />
        </li>
        {items.map((it, i) => {
          const Icon = ICONS[it.kind];
          return (
            <li key={it.id} {...entry(i)} className="relative pb-5 pl-6 last:pb-0 sm:pb-7 sm:pl-8">
              <span
                data-node=""
                className={`absolute -left-3 top-0 flex h-6 w-6 items-center justify-center rounded-full border bg-[#0b0b10] transition-[border-color,box-shadow,color] duration-300 sm:-left-4 sm:h-8 sm:w-8 ${
                  active === i ? 'border-white text-white shadow-[0_0_10px_rgba(255,255,255,0.45)]' : 'border-white/20 text-white/70'
                }`}
              >
                <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={1.75} />
              </span>

              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
                <a
                  href={`https://github.com/${it.repo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block max-w-full truncate text-[13px] font-semibold text-white hover:underline underline-offset-4 sm:text-sm"
                >
                  {it.repo}
                </a>
                <span aria-hidden className="hidden text-white/30 sm:inline">·</span>
                <time dateTime={it.at} className="w-full text-[11px] text-white/40 sm:w-auto sm:text-xs">
                  {now ? timeAgo(it.at, now) : it.at.slice(0, 10)}
                </time>
              </div>
              <p className="mt-1 line-clamp-2 break-words text-xs text-white/60 sm:text-sm">{it.text}</p>
              <span className="mt-2 block w-fit max-w-full truncate rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/70 sm:px-2 sm:text-xs">
                {it.tag}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
