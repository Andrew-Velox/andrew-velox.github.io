'use client';

// Adapted from the Insights chart in igmoni/devfolio-v2:
// https://github.com/igmoni/devfolio-v2/blob/main/src/components/home/InsightCard.tsx
import { useCallback, useEffect, useRef } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export type TrafficPoint = { date: string; visitors: number; pageviews: number };

type RGBA = [number, number, number, number];
type Palette = {
  visitors: { bright: RGBA; dim: RGBA };
  views: { bright: RGBA; dim: RGBA };
  dotStroke: string;
  cursor: string;
};

// The page uses a dark-first palette and flips the page in light mode.
const palette: Palette = {
  visitors: { bright: [22, 131, 232, 1], dim: [239, 246, 255, 0.5] },
  views: { bright: [255, 255, 255, 1], dim: [255, 255, 255, 0.25] },
  dotStroke: '#0a0a0a',
  cursor: '#52525b',
};

const STOP_COUNT = 6;
const EASE_POSITION = 0.18;
const EASE_STRENGTH = 0.14;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const toCss = (c: RGBA) => 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + c[3] + ')';
const lerpColor = (a: RGBA, b: RGBA, t: number) =>
  'rgba(' +
  Math.round(a[0] + (b[0] - a[0]) * t) +
  ', ' +
  Math.round(a[1] + (b[1] - a[1]) * t) +
  ', ' +
  Math.round(a[2] + (b[2] - a[2]) * t) +
  ', ' +
  (a[3] + (b[3] - a[3]) * t).toFixed(3) +
  ')';

type TooltipEntry = { dataKey?: string | number; value?: number };

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  const visitors = payload.find((item) => item.dataKey === 'visitors')?.value ?? 0;
  const views = payload.find((item) => item.dataKey === 'pageviews')?.value ?? 0;

  return (
    <div className="rounded-full bg-zinc-900 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap text-white shadow-lg">
      {visitors.toLocaleString()} visitors · {views.toLocaleString()} views, {label}
    </div>
  );
}

export default function TrafficInsightsChart({ points }: { points: TrafficPoint[] }) {
  const visitorsStops = useRef<(SVGStopElement | null)[]>([]);
  const viewsStops = useRef<(SVGStopElement | null)[]>([]);
  const centerRef = useRef(0);
  const strengthRef = useRef(0);
  const targetCenterRef = useRef(0);
  const targetStrengthRef = useRef(0);
  const countRef = useRef(points.length);
  const paletteRef = useRef<Palette>(palette);
  const rafRef = useRef<number | null>(null);
  const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const chartData = points.map((point) => ({
    ...point,
    day: dateFormat.format(new Date(point.date)),
  }));

  useEffect(() => {
    countRef.current = chartData.length;
  }, [chartData.length]);

  const applyGradient = useCallback(() => {
    const n = countRef.current;
    if (n < 2) return;

    const step = 1 / (n - 1);
    const half = step * 0.5;
    const feather = step * 0.2;
    const center = centerRef.current;
    const strength = strengthRef.current;
    const offsets = [
      0,
      clamp01(center - half - feather),
      clamp01(center - half),
      clamp01(center + half),
      clamp01(center + half + feather),
      1,
    ];

    (['visitors', 'views'] as const).forEach((key) => {
      const stops = key === 'visitors' ? visitorsStops.current : viewsStops.current;
      const { bright, dim } = paletteRef.current[key];
      const outside = lerpColor(bright, dim, strength);
      const inside = toCss(bright);
      const colors = [outside, outside, inside, inside, outside, outside];

      stops.forEach((stop, i) => {
        if (!stop) return;
        stop.setAttribute('offset', String(offsets[i]));
        stop.setAttribute('stop-color', colors[i]);
      });
    });
  }, []);

  const animate = useCallback(
    function tick() {
      const dc = targetCenterRef.current - centerRef.current;
      const ds = targetStrengthRef.current - strengthRef.current;

      centerRef.current += dc * EASE_POSITION;
      strengthRef.current += ds * EASE_STRENGTH;

      const settled = Math.abs(dc) < 0.0005 && Math.abs(ds) < 0.005;
      if (settled) {
        centerRef.current = targetCenterRef.current;
        strengthRef.current = targetStrengthRef.current;
        applyGradient();
        rafRef.current = null;
        return;
      }

      applyGradient();
      rafRef.current = requestAnimationFrame(tick);
    },
    [applyGradient],
  );

  const startAnimation = useCallback(() => {
    if (rafRef.current == null) rafRef.current = requestAnimationFrame(animate);
  }, [animate]);

  useEffect(() => {
    paletteRef.current = palette;
    applyGradient();
  }, [applyGradient]);

  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  const handleMouseMove = (state: { activeTooltipIndex?: number | string | null }) => {
    const index = Number(state?.activeTooltipIndex);
    const count = countRef.current;
    if (!Number.isFinite(index) || count < 2) return;

    const target = index / (count - 1);
    if (targetStrengthRef.current === 0) centerRef.current = target;
    targetCenterRef.current = target;
    targetStrengthRef.current = 1;
    startAnimation();
  };

  const handleMouseLeave = () => {
    targetStrengthRef.current = 0;
    startAnimation();
  };

  const visitorsVary = new Set(chartData.map((point) => point.visitors)).size > 1;
  const viewsVary = new Set(chartData.map((point) => point.pageviews)).size > 1;

  const renderStops = (key: 'visitors' | 'views', color: RGBA) =>
    Array.from({ length: STOP_COUNT }, (_, i) => (
      <stop
        key={i}
        ref={(element) => {
          const list = key === 'visitors' ? visitorsStops : viewsStops;
          list.current[i] = element;
        }}
        offset={i === STOP_COUNT - 1 ? 1 : 0}
        stopColor={toCss(color)}
      />
    ));

  return (
    <div className="traffic-chart h-36 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 30, right: 0, left: 0, bottom: 0 }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <defs>
            <linearGradient id="visitorsHighlight" x1="0" y1="0" x2="1" y2="0">
              {renderStops('visitors', palette.visitors.bright)}
            </linearGradient>
            <linearGradient id="viewsHighlight" x1="0" y1="0" x2="1" y2="0">
              {renderStops('views', palette.views.bright)}
            </linearGradient>
          </defs>

          <XAxis dataKey="day" hide />
          <YAxis hide domain={[0, 'auto']} />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ stroke: palette.cursor, strokeWidth: 1 }}
            wrapperStyle={{ outline: 'none', zIndex: 10 }}
            isAnimationActive
            animationDuration={200}
            animationEasing="ease-out"
          />

          <Line
            type="monotone"
            dataKey="pageviews"
            stroke={viewsVary ? 'url(#viewsHighlight)' : toCss(palette.views.bright)}
            strokeWidth={2}
            dot={false}
            activeDot={{
              r: 5,
              fill: toCss(palette.views.bright),
              stroke: palette.dotStroke,
              strokeWidth: 2,
            }}
            animationDuration={700}
          />
          <Line
            type="monotone"
            dataKey="visitors"
            stroke={visitorsVary ? 'url(#visitorsHighlight)' : toCss(palette.visitors.bright)}
            strokeWidth={2}
            dot={false}
            activeDot={{
              r: 5,
              fill: toCss(palette.visitors.bright),
              stroke: palette.dotStroke,
              strokeWidth: 2,
            }}
            animationDuration={700}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
