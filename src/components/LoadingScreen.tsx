'use client';

import { useState, useEffect, useRef } from 'react';

// Fixed places, so the server and the browser draw the same sky: left %, top %, twinkle delay in seconds
// The satellite's path round the globe, in the globe's own pixels: tilted, starting at the right and going in front first
const ORBIT = 'M136.9 20.2 A64 17 -18 0 1 15.1 59.8 A64 17 -18 0 1 136.9 20.2';

/** The ring and the satellite drawing it. Rendered behind the globe, and again in front showing only the near half. */
function Orbit({ side }: { side: 'back' | 'front' }) {
  return (
    <div className={`loader-orbit loader-orbit-${side}`}>
      <svg viewBox="0 0 152 80" width="152" height="80" fill="none">
        <path className="loader-ring" d={ORBIT} />
        <path className="loader-arc loader-glow" d={ORBIT} pathLength="100" />
        <path className="loader-arc" d={ORBIT} pathLength="100" />
      </svg>
      <div className="loader-craft" style={{ offsetPath: `path('${ORBIT}')` }}>
        <svg viewBox="0 0 22 11" width="22" height="11" shapeRendering="crispEdges">
          <path fill="#2370be" d="M0 3h7v7H0zm15 0h7v7h-7z" />
          <path fill="#a9dcf9" d="M1 4h2v5H1zm3 0h2v5H4zm12 0h2v5h-2zm3 0h2v5h-2z" />
          <path fill="#e2e8f0" d="M8 2h6v8H8zM7 6h8v1H7zm3-6h2v2h-2z" />
          <path fill="#2370be" d="M10 4h2v3h-2z" />
        </svg>
      </div>
    </div>
  );
}

const STARS = [
  [33.4, 17.9, 1.95], [9.8, 53.3, 1.1], [8.5, 50.7, 0.11], [43.8, 10.4, 0.27],
  [42.9, 80.1, 0.37], [24.0, 61.7, 2.84], [94.8, 8.3, 2.58], [30.2, 17.3, 0.35],
  [32.0, 79.1, 0.54], [8.9, 9.5, 0.62], [77.7, 68.3, 0.73], [85.3, 71.1, 0.86],
  [95.1, 14.9, 1.25], [74.2, 18.0, 1.47], [6.7, 65.5, 2.29], [56.9, 84.5, 0.94],
  [68.4, 58.7, 1.74], [45.9, 81.3, 2.83], [8.7, 68.5, 1.94], [96.4, 79.6, 0.85],
  [5.1, 46.5, 0.5], [14.0, 9.4, 2.3], [15.2, 26.8, 1.17], [84.9, 11.4, 1.35],
  [54.6, 85.3, 2.46], [84.2, 29.6, 1.25],
];

export default function LoadingScreen() {
  const [isLoading, setIsLoading] = useState(true);
  const [hide, setHide] = useState(false);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Seen already in this tab (see the script in layout.tsx): CSS has hidden it, so just take it away
    if (document.documentElement.classList.contains('seen')) {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    // Hide the loader as soon as the page reports it's fully loaded,
    // with a small floor so the scene is visible long enough to register.
    const FADE_MS = 660; // the length of the exit in globals.css
    const MIN_VISIBLE_MS = 700;
    const SAFETY_MS = 4000; // hard cap so it can never get stuck

    const finish = () => {
      if (!mounted) return;
      // Close the ring from wherever it has got to
      const close = (selector: string, property: 'strokeDashoffset' | 'offsetDistance', end: string) =>
        screen.current?.querySelectorAll(selector).forEach((part) =>
          part.animate({ [property]: [getComputedStyle(part)[property], end] }, { duration: 180, easing: 'ease-out', fill: 'forwards' }),
        );
      close('.loader-arc', 'strokeDashoffset', '0');
      close('.loader-craft', 'offsetDistance', '100%');
      setHide(true);
      // Remove from DOM after the CSS fade completes.
      window.setTimeout(() => mounted && setIsLoading(false), FADE_MS);
    };

    const start = performance.now();

    const onLoad = () => {
      const elapsed = performance.now() - start;
      const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);
      window.setTimeout(finish, remaining);
    };

    if (document.readyState === 'complete') {
      onLoad();
    } else {
      window.addEventListener('load', onLoad, { once: true });
    }

    // Safety cap in case 'load' never fires (rare network/CORS edge cases).
    safetyTimer = setTimeout(finish, SAFETY_MS);

    return () => {
      mounted = false;
      if (safetyTimer) clearTimeout(safetyTimer);
      window.removeEventListener('load', onLoad);
    };
  }, []);

  if (!isLoading) return null;

  return (
    <div
      ref={screen}
      role="status"
      aria-label="Loading"
      className={`loader fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden ${
        hide ? 'loader-done pointer-events-none' : ''
      }`}
    >
      {STARS.map(([left, top, delay]) => (
        <span key={`${left}-${top}`} className="loader-star" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }} />
      ))}

      {/* The white kitten on a small copy of the footer's globe; the satellite's ring is the progress */}
      <div className="loader-scene relative" aria-hidden="true">
        <Orbit side="back" />
        <div className="loader-cat">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/loader/cat.webp" alt="" width={52} height={54} draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/loader/cat-blink.webp" alt="" width={52} height={54} draggable={false} className="loader-blink" />
        </div>
        <div className="loader-planet" />
        <Orbit side="front" />
      </div>
    </div>
  );
}
