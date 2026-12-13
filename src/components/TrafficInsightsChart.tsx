'use client';

import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

export type TrafficPoint = { date: string; visitors: number; pageviews: number };

const VIEW_WIDTH = 760;
const LEFT = 24;
const RIGHT = 736;
const TOP = 18;
const BOTTOM = 154;
const numberFormat = new Intl.NumberFormat('en-US');
const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

function linePath(values: number[], max: number) {
  const points = values.map((value, i) => ({
    x: LEFT + (RIGHT - LEFT) * (i / Math.max(1, values.length - 1)),
    y: BOTTOM - (value / max) * (BOTTOM - TOP),
  }));
  if (points.length < 2) return '';

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    path += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return path;
}

export default function TrafficInsightsChart({ points, max }: { points: TrafficPoint[]; max: number }) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ index: number; x: number; y: number } | null>(null);
  const selected = active ? points[active.index] : null;
  const position = (index: number) => ({
    x: LEFT + (RIGHT - LEFT) * (index / Math.max(1, points.length - 1)),
    visitorsY: BOTTOM - ((points[index]?.visitors ?? 0) / max) * (BOTTOM - TOP),
    pageviewsY: BOTTOM - ((points[index]?.pageviews ?? 0) / max) * (BOTTOM - TOP),
  });

  const updateFromPointer = (clientX: number, clientY: number) => {
    const bounds = chartRef.current?.getBoundingClientRect();
    if (!bounds || points.length === 0) return;
    const localX = clientX - bounds.left;
    const plotRatio = Math.max(0, Math.min(1, (localX / bounds.width * VIEW_WIDTH - LEFT) / (RIGHT - LEFT)));
    const index = Math.round(plotRatio * (points.length - 1));
    const tooltipWidth = 156;
    const tooltipHeight = 66;
    setActive({
      index,
      x: Math.max(8, Math.min(bounds.width - tooltipWidth - 8, localX + 12)),
      y: Math.max(8, Math.min(bounds.height - tooltipHeight - 8, clientY - bounds.top - tooltipHeight - 12)),
    });
  };

  const moveWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const index = active?.index ?? (event.key === 'ArrowRight' ? -1 : points.length);
    const next = Math.max(0, Math.min(points.length - 1, index + (event.key === 'ArrowRight' ? 1 : -1)));
    const bounds = chartRef.current?.getBoundingClientRect();
    if (!bounds || points.length === 0) return;
    const xRatio = (LEFT + (RIGHT - LEFT) * (next / Math.max(1, points.length - 1))) / VIEW_WIDTH;
    setActive({
      index: next,
      x: Math.max(8, Math.min(bounds.width - 164, xRatio * bounds.width)),
      y: 8,
    });
  };

  const selectedPosition = active ? position(active.index) : null;

  return (
    <div
      ref={chartRef}
      role="group"
      aria-label="Visitors and page views by day for the last seven days. Use the left and right arrow keys to inspect each day."
      tabIndex={0}
      onPointerMove={(event) => updateFromPointer(event.clientX, event.clientY)}
      onPointerLeave={() => setActive(null)}
      onFocus={() => {
        if (!active && points.length) updateFromPointer(chartRef.current!.getBoundingClientRect().left, chartRef.current!.getBoundingClientRect().top + 20);
      }}
      onBlur={() => setActive(null)}
      onKeyDown={moveWithKeyboard}
      className="relative mt-3 h-44 w-full outline-none focus-visible:ring-1 focus-visible:ring-white/30 sm:h-48"
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${VIEW_WIDTH} 180`}
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
      >
        <path
          d={linePath(points.map((point) => point.visitors), max)}
          fill="none"
          stroke="#0080ff"
          strokeWidth="2"
          strokeOpacity={active ? 0.45 : 1}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={linePath(points.map((point) => point.pageviews), max)}
          fill="none"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2"
          strokeOpacity={active ? 0.45 : 1}
          vectorEffect="non-scaling-stroke"
        />
        {active && selectedPosition && (
          <>
            <line
              x1={selectedPosition.x}
              y1={TOP}
              x2={selectedPosition.x}
              y2={BOTTOM}
              stroke="rgba(255,255,255,0.32)"
              strokeWidth="1"
              strokeDasharray="3 5"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={selectedPosition.x} cy={selectedPosition.visitorsY} r="4" fill="#0080ff" stroke="#11151d" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <circle cx={selectedPosition.x} cy={selectedPosition.pageviewsY} r="4" fill="#fff" stroke="#11151d" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>

      {active && selected && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 min-w-[140px] rounded-lg border border-white/15 bg-[#11151d]/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md"
          style={{ left: active.x, top: active.y }}
        >
          <p className="mb-1.5 text-[11px] text-white/55">{dateFormat.format(new Date(selected.date))}</p>
          <p className="flex items-center justify-between gap-4 text-white/75">
            <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sky-500" />Visitors</span>
            <strong className="font-medium tabular-nums text-white">{numberFormat.format(selected.visitors)}</strong>
          </p>
          <p className="mt-1 flex items-center justify-between gap-4 text-white/75">
            <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white" />Views</span>
            <strong className="font-medium tabular-nums text-white">{numberFormat.format(selected.pageviews)}</strong>
          </p>
        </div>
      )}
    </div>
  );
}
