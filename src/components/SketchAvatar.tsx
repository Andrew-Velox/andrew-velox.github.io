'use client';

// The hand-drawn avatar. Its lines draw themselves on, one after another, the eyes open once it is done, and then
// they follow the pointer and blink now and then. The drawing comes from scripts/avatar (see src/data/avatarSketch.ts).
import { useEffect, useRef, type CSSProperties } from 'react';
import { AVATAR_SKETCH, type SketchEye } from '../data/avatarSketch';

const { viewBox, face, strokeWidth, drawn, strokes, eyes, nose } = AVATAR_SKETCH;

const LOOK_X = 16; // how far the eyes can move, in drawing units
const LOOK_Y = 12;
const NOSE_FOLLOWS = 0.35; // the nose moves a little with them, so the head seems to turn
const BLINK_MS = 160;

/** Send this on window to point the eyes at something other than the pointer, like the caret in a field.
    `{ x, y }` is a spot on screen (client pixels), `null` hands the eyes back to the pointer, `{ blink: true }`
    blinks twice. Moving the pointer takes the eyes back too. */
export const SKETCH_LOOK = 'sketch-look';
export type SketchLook = { x: number; y: number } | { blink: true } | null;

/** An eye or the nose: a short thick line with round ends. `scale` makes it bolder for small sizes. */
function Pill({ eye, scale = 1 }: { eye: SketchEye; scale?: number }) {
  const half = (eye.length * scale) / 2;
  return (
    <g transform={`rotate(${eye.angle})`}>
      <path d={`M${-half} 0L${half} 0`} strokeWidth={eye.width * scale} />
    </g>
  );
}

export default function SketchAvatar({
  className,
  weight = 1,
  label = 'Drawing of Mohabbat',
  drawOnView = false,
  crop = 'full',
  eyeScale = 1,
  minLength = 0,
}: {
  className?: string;
  /** thicker lines for small sizes; the CSS variable --sketch-weight, if set, wins (so it can change with the screen) */
  weight?: number;
  label?: string;
  /** hold the drawing until it scrolls into view, for places below the fold */
  drawOnView?: boolean;
  /** the whole drawing, or a square around the face for small round badges */
  crop?: 'full' | 'face';
  /** bolder eyes, for small sizes */
  eyeScale?: number;
  /** leave out strokes shorter than this (in drawing units), which only add noise when small */
  minLength?: number;
}) {
  const frame = crop === 'face' ? face : viewBox;
  const svgRef = useRef<SVGSVGElement>(null);
  const lookRef = useRef<SVGGElement>(null);
  const noseRef = useRef<SVGGElement>(null);
  const lidRefs = useRef<(SVGGElement | null)[]>([]);

  useEffect(() => {
    const svg = svgRef.current;
    const look = lookRef.current;
    const noseEl = noseRef.current;
    if (!svg || !look || !noseEl) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const [VX, VY, VW] = frame.split(' ').map(Number);
    const eyesX = (eyes[0].x + eyes[1].x) / 2;
    const eyesY = (eyes[0].y + eyes[1].y) / 2;
    let pointer: { x: number; y: number } | null = null;
    let held: { x: number; y: number } | null = null; // a spot the page asked it to look at
    let x = 0;
    let y = 0;
    let raf = 0;
    let last = 0;
    let blinkAt = Infinity; // set once the drawing starts
    let started = false;
    let inView = false;
    let blinks = 0; // a second blink queued right after this one

    const onMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
      held = null;
    };
    const onLook = (e: Event) => {
      const look = (e as CustomEvent<SketchLook>).detail;
      if (!look) held = null;
      else if ('blink' in look) {
        if (started) {
          blinkAt = performance.now();
          blinks = 1;
        }
      } else held = look;
    };
    const onLeave = () => {
      pointer = null;
    };

    const tick = (now: number) => {
      const passed = last ? Math.min(64, now - last) : 16;
      last = now;

      // Waiting to be seen: start once most of it is on screen. Checked here rather than with an observer threshold,
      // which can miss the moment when the page jumps straight to it.
      if (!started) {
        const box = svg.getBoundingClientRect();
        const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
        if (shown >= box.height * 0.5) begin();
      }

      // Where to look: towards the pointer, further the further away it is
      let tx = 0;
      let ty = 0;
      const target = held ?? pointer;
      if (target) {
        const box = svg.getBoundingClientRect();
        const scale = box.width / VW;
        const cx = box.left + (eyesX - VX) * scale;
        const cy = box.top + (eyesY - VY) * scale;
        const dx = target.x - cx;
        const dy = target.y - cy;
        const distance = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, distance / Math.max(160, box.width * 0.9));
        tx = (dx / distance) * LOOK_X * reach;
        ty = (dy / distance) * LOOK_Y * reach;
      }
      const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-passed / 90);
      x += (tx - x) * ease;
      y += (ty - y) * ease;
      look.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      noseEl.setAttribute('transform', `translate(${(x * NOSE_FOLLOWS).toFixed(2)} ${(y * NOSE_FOLLOWS).toFixed(2)})`);

      // Blinking: down and up again, squashing each eye towards its middle
      let open = 1;
      if (!reducedMotion.matches && now >= blinkAt) {
        const t = (now - blinkAt) / BLINK_MS;
        if (t >= 1) {
          if (blinks > 0) {
            blinks--;
            blinkAt = now + 90;
          } else {
            blinkAt = now + 2400 + Math.random() * 3800;
            blinks = Math.random() < 0.25 ? 1 : 0;
          }
        } else {
          open = Math.max(0.08, Math.abs(1 - 2 * t));
        }
      }
      for (const lid of lidRefs.current) lid?.setAttribute('transform', `scale(1 ${open.toFixed(3)})`);

      raf = requestAnimationFrame(tick);
    };

    // A tap on the face blinks right away
    const onTap = () => {
      if (started) blinkAt = performance.now();
    };

    const begin = () => {
      started = true;
      svg.classList.remove('sketch-waiting');
      blinkAt = performance.now() + drawn * 1000 + 1600;
    };
    if (!drawOnView) begin();

    // Only busy while it can be seen
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        cancelAnimationFrame(raf);
        last = 0;
        if (inView && !document.hidden) raf = requestAnimationFrame(tick);
      },
      { threshold: 0 },
    );
    observer.observe(svg);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    window.addEventListener(SKETCH_LOOK, onLook);
    document.documentElement.addEventListener('pointerleave', onLeave);
    svg.addEventListener('pointerdown', onTap);

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (inView && !document.hidden) raf = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener(SKETCH_LOOK, onLook);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      svg.removeEventListener('pointerdown', onTap);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [drawOnView, frame]);

  return (
    <svg
      ref={svgRef}
      viewBox={frame}
      className={`sketch-avatar ${drawOnView ? 'sketch-waiting' : ''} ${className ?? ''}`}
      fill="none"
      stroke="currentColor"
      style={
        {
          '--sketch-eyes-at': `${drawn}s`,
          strokeWidth: `calc(var(--sketch-weight, ${weight}) * ${strokeWidth}px)`,
        } as CSSProperties
      }
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
    >
      {strokes.map((stroke, index) =>
        stroke.length < minLength ? null : (
          <path
            key={index}
            className="sketch-line"
            d={stroke.d}
            pathLength={1}
            style={{
              animationDelay: `${stroke.delay}s`,
              animationDuration: `${stroke.duration}s`,
            }}
          />
        ),
      )}

      <g className="sketch-face">
        <g ref={lookRef}>
          {eyes.map((eye, index) => (
            <g key={index} transform={`translate(${eye.x} ${eye.y})`}>
              <g
                ref={(el) => {
                  lidRefs.current[index] = el;
                }}
              >
                <Pill eye={eye} scale={eyeScale} />
              </g>
            </g>
          ))}
        </g>
        <g ref={noseRef}>
          <g transform={`translate(${nose.x} ${nose.y})`}>
            <Pill eye={nose} scale={Math.min(eyeScale, 1.4)} />
          </g>
        </g>
      </g>
    </svg>
  );
}
