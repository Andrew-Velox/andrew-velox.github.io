'use client';

import React, { useMemo, useRef, useEffect, useCallback } from 'react';

const FALLBACK =
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" ' +
  'width="160" height="220"><rect width="100%" height="100%" ' +
  'fill="%23e2e8f0"/><text x="50%" y="50%" dominant-baseline="middle"' +
  ' text-anchor="middle" fill="%234a5568" font-size="18">Image</text></svg>';

const DEFAULT_IMAGES = [
  'https://i.pinimg.com/736x/9f/09/45/9f0945103fc6158cb16e1828a2665b5c.jpg',
  'https://i.pinimg.com/1200x/6e/4c/39/6e4c394783c731f261f295e7ffd1deed.jpg',
  'https://i.pinimg.com/1200x/1e/0c/1c/1e0c1c9c868bf07b4c27a275fb3087af.jpg',
  'https://i.pinimg.com/736x/30/91/09/3091098a15810ddbbd58d5e007bc7207.jpg',
  'https://i.pinimg.com/736x/07/cf/4a/07cf4a3a6f4144b4c7ac8e2ec5978dc1.jpg',
  'https://i.pinimg.com/736x/5d/bf/f2/5dbff2b4c0fdcb9815e989f0db386f95.jpg',
];

const CARD_W = 180;
const CARD_H = 240;
const RADIUS = 240;
const TILT_SENSITIVITY = 1;
const DRAG_SENSITIVITY = 0.2;
const WHEEL_SENSITIVITY = 0.05;
const INERTIA_FRICTION = 0.9;
const AUTOSPIN_SPEED = 0.015;
const IDLE_TIMEOUT = 2000;
const CLICK_THRESHOLD = 6;
const GOTO_EASE = 0.12;

// Angular gap between neighbours stays ~50° whatever the count, capped at a full ring.
const arcFor = (n: number) => Math.min(360, Math.max(0, (n - 1) * 50));
const angleOf = (i: number, n: number) => (n > 1 ? (i * arcFor(n)) / (n - 1) - arcFor(n) / 2 : 0);

// Bright, curated gradients; a stable pick per title so colours don't shuffle.
const GRADIENTS = [
  ['#ff3d9a', '#ff8a4c'], // pink → orange
  ['#6a5cff', '#2ec5ff'], // indigo → sky
  ['#00c9a7', '#5be37d'], // teal → green
  ['#ff6b6b', '#ffb347'], // coral → amber
  ['#a64dff', '#ff5fc8'], // violet → magenta
  ['#2f80ff', '#7af0ff'], // blue → cyan
];
export const gradientFor = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
};

interface CardProps {
  index: number;
  src: string;
  transform: string;
  cardW: number;
  cardH: number;
  onClick?: () => void;
  label?: string;
  description?: string;
  crisp?: boolean;
}

const Card = React.memo(({ index, src, transform, cardW, cardH, onClick, label, description, crisp }: CardProps) => {
  const [c1, c2] = gradientFor(label ?? '');
  return (
    <div
      data-card={index}
      className="absolute"
      style={{
        width: cardW,
        height: cardH,
        transform,
        transformStyle: 'preserve-3d',
        willChange: crisp ? undefined : 'transform',
      }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={label ? `Open ${label} details` : 'Open project details'}
        className={`h-full w-full cursor-pointer p-0 text-left transition-transform duration-300 hover:scale-[1.025] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
          label ? 'flex flex-col rounded-2xl' : 'block overflow-hidden rounded-2xl'
        }`}
        style={{ backfaceVisibility: 'hidden' }}
      >
        {label ? (
          <span
            className="keep-colors relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl ring-1 ring-white/25"
            style={{
              background: `linear-gradient(145deg, ${c1}, ${c2})`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 18px 40px -18px ${c1}aa`,
            }}
          >
            {/* soft highlight in the top-left corner */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: 'radial-gradient(120% 80% at 0% 0%, rgba(255,255,255,0.28), transparent 55%)' }}
            />

            <span className="relative z-10 flex items-start justify-between gap-3 p-3.5 sm:p-4">
              <span className="line-clamp-2 text-xs font-medium leading-snug text-white drop-shadow-sm sm:text-sm">
                {description}
              </span>
              <span
                aria-hidden
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur-sm"
              >
                <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12L12 4M6 4h6v6" />
                </svg>
              </span>
            </span>

            {/* Screenshot in a browser window that bleeds off the bottom-right */}
            <span
              className="absolute left-[10%] right-[-8%] top-[44%] flex flex-col overflow-hidden rounded-t-lg border border-white/30 bg-[#111] shadow-[0_20px_40px_-10px_rgba(0,0,0,0.55)]"
              style={{ height: '74%' }}
            >
              <span className="flex h-[18px] shrink-0 items-center gap-1 bg-[#1b1b1b] px-2" aria-hidden>
                <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={label}
                className="pointer-events-none min-h-0 w-full flex-1 object-cover object-top"
                loading="lazy"
                draggable={false}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = FALLBACK;
                }}
              />
            </span>
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt="Carousel item"
            width={cardW}
            height={cardH}
            className="pointer-events-none h-full w-full object-cover"
            loading="lazy"
            draggable={false}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = FALLBACK;
            }}
          />
        )}
      </button>
    </div>
  );
});
Card.displayName = 'Card';

interface Carousel3DProps {
  images?: string[];
  /** Optional project names; when given, each image becomes a card with a name footer. */
  labels?: string[];
  descriptions?: string[];
  radius?: number;
  cardW?: number;
  cardH?: number;
  onCardClick?: (index: number) => void;
  /** Hijack mouse-wheel to spin the carousel (default). Turn off on scrolling pages. */
  captureWheel?: boolean;
  /** Sharper rendering: gentler perspective (less front-card magnification) and no will-change rasterisation. */
  crisp?: boolean;
  /** Called with the index of the card currently facing the viewer. */
  onActiveChange?: (index: number) => void;
}

const stopDrag = {
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
};

const Carousel3D = React.memo(
  ({
    images = DEFAULT_IMAGES,
    labels,
    descriptions,
    radius = RADIUS,
    cardW = CARD_W,
    cardH = CARD_H,
    onCardClick,
    captureWheel = true,
    crisp = false,
    onActiveChange,
  }: Carousel3DProps) => {
    const parentRef = useRef<HTMLDivElement>(null);
    const wheelRef = useRef<HTMLDivElement>(null);

    const rotationRef = useRef(0);
    const targetRotationRef = useRef<number | null>(null);
    const tiltRef = useRef(0);
    const targetTiltRef = useRef(0);
    const velocityRef = useRef(0);
    const isDraggingRef = useRef(false);
    const dragStartRef = useRef(0);
    const initialRotationRef = useRef(0);
    const dragStartYRef = useRef(0);
    const dragDistanceRef = useRef(0);
    const lastInteractionRef = useRef(Date.now());
    const animationFrameRef = useRef<number | null>(null);
    const onActiveChangeRef = useRef(onActiveChange);
    const activeRef = useRef(-1);
    const countRef = useRef(images.length);
    const opacitiesRef = useRef<number[]>([]);
    const reduceMotionRef = useRef(false);

    useEffect(() => {
      onActiveChangeRef.current = onActiveChange;
      countRef.current = images.length;
      activeRef.current = -1; // re-announce after the set changes
      opacitiesRef.current = [];
    }, [onActiveChange, images]);

    useEffect(() => {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => {
        reduceMotionRef.current = mq.matches;
      };
      update();
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }, []);

    useEffect(() => {
      const handleMouseMove = (e: MouseEvent) => {
        if (!parentRef.current || isDraggingRef.current) return;
        lastInteractionRef.current = Date.now();
        const parentRect = parentRef.current.getBoundingClientRect();
        const mouseY = e.clientY - parentRect.top;
        const normalizedY = (mouseY / parentRect.height - 0.5) * 2;
        targetTiltRef.current = reduceMotionRef.current ? 0 : -normalizedY * TILT_SENSITIVITY;
      };
      window.addEventListener('mousemove', handleMouseMove);
      return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    // Mouse wheel over the carousel adds to velocity (so the same inertia /
    // friction smoothing applies as for click+drag, instead of snapping).
    useEffect(() => {
      const el = parentRef.current;
      if (!el || !captureWheel) return;
      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        targetRotationRef.current = null;
        lastInteractionRef.current = Date.now();
        velocityRef.current += e.deltaY * WHEEL_SENSITIVITY;
      };
      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => el.removeEventListener('wheel', handleWheel);
    }, [captureWheel]);

    // Reset rotation when the image set changes (e.g. filter applied), so the
    // first card lands at the front instead of inheriting a stale angle.
    useEffect(() => {
      rotationRef.current = 0;
      targetRotationRef.current = null;
      velocityRef.current = 0;
      lastInteractionRef.current = Date.now();
      if (wheelRef.current) {
        wheelRef.current.style.transform = `rotateX(${tiltRef.current}deg) rotateY(0deg)`;
      }
    }, [images]);

    useEffect(() => {
      const animate = () => {
        if (!isDraggingRef.current) {
          if (targetRotationRef.current !== null) {
            const diff = targetRotationRef.current - rotationRef.current;
            velocityRef.current = 0;
            if (Math.abs(diff) < 0.05) {
              rotationRef.current = targetRotationRef.current;
              targetRotationRef.current = null;
            } else {
              rotationRef.current += diff * GOTO_EASE;
            }
          } else if (Math.abs(velocityRef.current) > 0.01) {
            rotationRef.current += velocityRef.current;
            velocityRef.current *= INERTIA_FRICTION;
          } else if (!reduceMotionRef.current && Date.now() - lastInteractionRef.current > IDLE_TIMEOUT) {
            rotationRef.current += AUTOSPIN_SPEED;
          }
        }
        tiltRef.current += (targetTiltRef.current - tiltRef.current) * 0.1;

        // Which card faces the viewer? Card i sits at angle a_i, so it is
        // frontmost when a_i + rotation ≡ 0. Cards further round the ring fade
        // so the front card reads as the subject.
        const n = countRef.current;
        if (n > 0) {
          let best = 0;
          let bestDist = Infinity;
          const children = wheelRef.current?.children;
          for (let i = 0; i < n; i++) {
            const d = Math.abs((((angleOf(i, n) + rotationRef.current) % 360) + 540) % 360 - 180);
            if (d < bestDist) {
              bestDist = d;
              best = i;
            }
            const el = children?.[i] as HTMLElement | undefined;
            if (el) {
              const op = d <= 40 ? 1 : Math.max(0.3, 1 - (d - 40) / 100);
              const prev = opacitiesRef.current[i];
              if (prev === undefined || Math.abs(prev - op) > 0.01) {
                opacitiesRef.current[i] = op;
                el.style.opacity = op.toFixed(2);
              }
            }
          }
          if (best !== activeRef.current) {
            activeRef.current = best;
            onActiveChangeRef.current?.(best);
          }
        }

        if (wheelRef.current) {
          wheelRef.current.style.transform = `rotateX(${tiltRef.current}deg) rotateY(${rotationRef.current}deg)`;
        }
        animationFrameRef.current = requestAnimationFrame(animate);
      };
      animationFrameRef.current = requestAnimationFrame(animate);
      return () => {
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      };
    }, []);

    // Rotate the shortest way round so card `index` faces the viewer.
    const goTo = useCallback((index: number) => {
      const n = countRef.current;
      if (n === 0) return;
      const base = -angleOf(index, n);
      const k = Math.round((rotationRef.current - base) / 360);
      targetRotationRef.current = base + 360 * k;
      velocityRef.current = 0;
      lastInteractionRef.current = Date.now();
    }, []);

    const step = useCallback(
      (dir: 1 | -1) => {
        const n = countRef.current;
        if (n === 0) return;
        const current = activeRef.current < 0 ? 0 : activeRef.current;
        goTo((current + dir + n) % n);
      },
      [goTo]
    );

    const handleDragStart = useCallback((clientX: number, clientY: number) => {
      lastInteractionRef.current = Date.now();
      targetRotationRef.current = null;
      isDraggingRef.current = true;
      velocityRef.current = 0;
      dragStartRef.current = clientX;
      dragStartYRef.current = clientY;
      dragDistanceRef.current = 0;
      initialRotationRef.current = rotationRef.current;
    }, []);

    const handleDragMove = useCallback((clientX: number, clientY: number) => {
      if (!isDraggingRef.current) return;
      lastInteractionRef.current = Date.now();
      const deltaX = clientX - dragStartRef.current;
      const deltaY = clientY - dragStartYRef.current;
      dragDistanceRef.current = Math.max(dragDistanceRef.current, Math.hypot(deltaX, deltaY));
      const newRotation = initialRotationRef.current + deltaX * DRAG_SENSITIVITY;
      velocityRef.current = newRotation - rotationRef.current;
      rotationRef.current = newRotation;
    }, []);

    const handleDragEnd = useCallback(() => {
      isDraggingRef.current = false;
      lastInteractionRef.current = Date.now();
    }, []);

    const handleCardClick = useCallback(
      (index: number) => {
        if (dragDistanceRef.current >= CLICK_THRESHOLD) return;
        onCardClick?.(index);
      },
      [onCardClick]
    );

    const onMouseDown = (e: React.MouseEvent) => handleDragStart(e.clientX, e.clientY);
    const onMouseMove = (e: React.MouseEvent) => handleDragMove(e.clientX, e.clientY);
    const onTouchStart = (e: React.TouchEvent) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY);
    const onTouchMove = (e: React.TouchEvent) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY);

    const onKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      }
    };

    const cards = useMemo(() => {
      const n = images.length;
      const arc = arcFor(n);
      // When the arc is small, scale cards down so adjacent items have a
      // visible gap and the cards don't merge together at the front.
      const halfArc = (arc / 2) * (Math.PI / 180);
      const cardScale = halfArc > 0 ? Math.min(1, (radius * Math.sin(halfArc)) / 180) : 1;
      if (arc === 0) {
        return images.map((src, idx) => ({
          key: idx,
          src,
          transform: `translateZ(${radius}px) scale(${cardScale})`,
        }));
      }
      return images.map((src, idx) => ({
        key: idx,
        src,
        transform: `rotateY(${angleOf(idx, n)}deg) translateZ(${radius}px) scale(${cardScale})`,
      }));
    }, [images, radius]);

    return (
      <div
        ref={parentRef}
        role="group"
        aria-roledescription="carousel"
        aria-label="Projects. Use the left and right arrow keys to rotate."
        tabIndex={0}
        className="relative flex h-full w-full cursor-grab items-center justify-center overflow-hidden font-sans active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-500"
        style={{ userSelect: 'none' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={handleDragEnd}
        onMouseLeave={handleDragEnd}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={handleDragEnd}
        onKeyDown={onKeyDown}
      >
        {/* Floor shadow under the ring */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-[10%] left-1/2 h-8 w-[55%] -translate-x-1/2 rounded-[50%] blur-xl"
          style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,0.7), transparent)' }}
        />

        <div
          className="relative"
          style={{
            perspective: crisp ? 3500 : 1500,
            perspectiveOrigin: 'center',
            width: Math.max(cardW * 1.5, radius * 2.2),
            height: Math.max(cardH * 1.8, radius * 1.5),
          }}
        >
          <div
            ref={wheelRef}
            className="relative"
            style={{
              width: cardW,
              height: cardH,
              transformStyle: 'preserve-3d',
              willChange: crisp ? undefined : 'transform',
              position: 'absolute',
              left: '50%',
              top: '50%',
              marginLeft: -cardW / 2,
              marginTop: -cardH / 2,
            }}
          >
            {cards.map((card) => (
              <Card
                key={card.key}
                index={card.key}
                src={card.src}
                label={labels?.[card.key]}
                description={descriptions?.[card.key]}
                crisp={crisp}
                transform={card.transform}
                cardW={cardW}
                cardH={cardH}
                onClick={() => handleCardClick(card.key)}
              />
            ))}
          </div>
        </div>

        {/* Controls */}
        {images.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-between px-3 sm:px-4">
            <p className="hidden text-xs text-white/40 sm:block">Drag or scroll to rotate</p>
            <div className="mx-auto flex gap-2 sm:mx-0">
              {([-1, 1] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  {...stopDrag}
                  onClick={() => step(dir)}
                  aria-label={dir === -1 ? 'Previous project' : 'Next project'}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/80 backdrop-blur transition-colors hover:border-white/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
                >
                  <svg
                    viewBox="0 0 16 16"
                    className={`h-4 w-4 ${dir === -1 ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M3 8h10M9 4l4 4-4 4" />
                  </svg>
                </button>
              ))}
            </div>
            <span className="hidden w-[9.5rem] sm:block" aria-hidden />
          </div>
        )}
      </div>
    );
  }
);
Carousel3D.displayName = 'Carousel3D';

export default Carousel3D;