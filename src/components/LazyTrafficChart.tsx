'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { TrafficPoint } from './TrafficInsightsChart';

// The chart library is the site's largest script, and the chart sits at the very bottom of the page
/** A faint line where the chart will be */
function Placeholder() {
  return (
    <svg aria-hidden className="skeleton-pulse h-36 w-full" viewBox="0 0 700 144" preserveAspectRatio="none" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2">
      <path d="M0 120C90 120 110 60 180 60S280 112 350 112S450 80 520 80S640 40 700 40" vectorEffect="non-scaling-stroke" />
      <path d="M0 143H700" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const Chart = dynamic(() => import('./TrafficInsightsChart'), { ssr: false, loading: Placeholder });

export default function LazyTrafficChart({ points }: { points: TrafficPoint[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '600px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Holds the chart's height, so nothing moves when it arrives
  return (
    <div ref={box} className="min-h-36">
      {near ? <Chart points={points} /> : <Placeholder />}
    </div>
  );
}
