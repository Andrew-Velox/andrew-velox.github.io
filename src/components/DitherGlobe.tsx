'use client';

// Recreates the reference site's blue dithered Earth and orbiting satellite for this portfolio footer.
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import landPolygons from '../lib/ditherEarth.json';
import { hideHint, markTried } from '../lib/hints';

type LandPolygon = [number, number][][];
type ColorName = 'deep' | 'ocean' | 'light' | 'cloud' | 'body';
type Texture = { detail: Float32Array; flags: Uint8Array };

export const MAP_W = 720;
export const MAP_H = 360;
const TWO_PI = Math.PI * 2;
const MAX_CANVAS_WIDTH = 960;
const PIXEL_SIZE = 2;
const SPIN_START = 0.1;
const SPIN = 0.000018;
const MAX_STEP_MS = 100;
const STEPS_PER_MAP_PIXEL = 4;
// Pulling past the end of the page opens the whole globe. A shorter pull gives a little, then springs back.
const WHEEL_PULL = 900; // wheel or trackpad distance needed to open
const TOUCH_PULL = 280; // finger distance needed to open
const GIVE = 0.14; // how far it comes up just short of opening (1 would be fully open)

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const DEFAULT_COLORS: Record<ColorName, string> = {
  deep: '19 54 103',
  ocean: '35 112 190',
  light: '169 220 249',
  cloud: '246 251 255',
  body: '226 232 240',
};

// Dragging the globe
const TILT = Math.atan2(0.75, 0.66); // how far the north pole leans away while only the top of the globe shows
const OPEN_TILT = 0; // and once all of it shows: standing upright
const MAX_TILT = 1.45;
const GLIDE_MS = 420; // how quickly a flick runs out
const UPRIGHT_AFTER_MS = 4500; // left alone this long after a drag, the axis goes back to its resting lean
const UPRIGHT_MS = 450; // how quickly it gets there

const PALETTE: ColorName[] = ['deep', 'ocean', 'light'];
const LAND = landPolygons as unknown as LandPolygon[];

let landMask: Uint8Array | null = null;
let worldTexture: Texture | null = null;

function getLandMask() {
  if (landMask) return landMask;

  const map = document.createElement('canvas');
  map.width = MAP_W;
  map.height = MAP_H;
  const context = map.getContext('2d', { willReadFrequently: true });
  if (!context) return null;

  context.fillStyle = 'white';
  for (const polygon of LAND) {
    context.beginPath();
    for (const ring of polygon) {
      ring.forEach(([longitude, latitude], index) => {
        const x = ((longitude + 180) / 360) * MAP_W;
        const y = ((90 - latitude) / 180) * MAP_H;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
    }
    context.fill('evenodd');
  }

  const rgba = context.getImageData(0, 0, MAP_W, MAP_H).data;
  landMask = new Uint8Array(MAP_W * MAP_H);
  for (let index = 0; index < landMask.length; index++) {
    landMask[index] = rgba[index * 4 + 3] > 0 ? 1 : 0;
  }
  return landMask;
}

export function getWorldTexture() {
  if (worldTexture) return worldTexture;
  const land = getLandMask();
  if (!land) return null;

  const detail = new Float32Array(MAP_W * MAP_H);
  const flags = new Uint8Array(MAP_W * MAP_H);

  for (let row = 0; row < MAP_H; row++) {
    const latitude = (0.5 - (row + 0.5) / MAP_H) * Math.PI;
    for (let column = 0; column < MAP_W; column++) {
      const longitude = ((column + 0.5) / MAP_W - 0.5) * TWO_PI;
      const index = row * MAP_W + column;
      const isLand = land[index] === 1;
      const terrain = Math.sin(longitude * 24) * Math.sin(latitude * 29) * 0.05;

      detail[index] = isLand ? 0.12 + terrain : 0;
      flags[index] = isLand ? 1 : 0;
    }
  }

  worldTexture = { detail, flags };
  return worldTexture;
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** Size and position of the sphere, in CSS pixels. `open` runs from 0 (only its cap) to 1 (all of it). */
function view(width: number, open: number) {
  const wide = window.innerWidth >= 640;
  const closedHeight = Math.max(width / 4, wide ? 208 : 160); // matches the container's aspect and min height
  const closedRadius = width * 0.68;
  const closedCenter = closedHeight + Math.sqrt(Math.max(0, closedRadius * closedRadius - (width * width) / 4));

  const top = 44; // room for the satellite
  const bottom = wide ? 112 : 56; // clear of the sticky bar, or of the copyright chip
  const size = Math.max(160, Math.min(width * 0.86, window.innerHeight - top - bottom - (wide ? 40 : 16)));

  return {
    height: lerp(closedHeight, Math.max(closedHeight, top + size + bottom), open),
    radius: lerp(closedRadius, size / 2, open),
    centerY: lerp(closedCenter, top + size / 2, open),
  };
}

function satelliteOrbit(width: number, open: number): Keyframe[] {
  const { height, radius, centerY } = view(width, open);

  return Array.from({ length: 97 }, (_, index) => {
    const angle = (index / 96) * TWO_PI - 0.8;
    const depth = Math.cos(angle);
    const x = Math.sin(angle) * lerp(width * 0.42, radius * 1.12, open);
    const y = lerp(
      height * (0.28 + Math.sin(angle) * 0.1 - depth * 0.16),
      centerY - radius * (0.3 - Math.sin(angle) * 0.2 + depth * 0.4),
      open,
    );
    // Behind the globe it fades out as it crosses the edge
    const clearance = Math.hypot(x, y - centerY) - radius;
    const opacity = depth >= 0 ? 1 : Math.max(0, Math.min(1, (clearance - 6) / 18));

    return {
      offset: index / 96,
      transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${-18 + Math.sin(angle) * 14}deg) scale(${0.86 + depth * 0.14})`,
      opacity,
    };
  });
}

function readPalette(element: Element) {
  const style = getComputedStyle(element);
  return PALETTE.map((name) => {
    const configured = style.getPropertyValue(`--vector-globe-${name}`).trim();
    let channels = (configured || DEFAULT_COLORS[name]).split(/\s+/).map(Number);
    if (channels.length !== 3 || !channels.every(Number.isFinite)) {
      channels = DEFAULT_COLORS[name].split(' ').map(Number);
    }
    return ((255 << 24) | (channels[2] << 16) | (channels[1] << 8) | channels[0]) >>> 0;
  });
}

// --- The satellite can be picked up, dragged and thrown; it drifts off, then glides back to its orbit ---
const SAT_W = 48; // h-9 w-12
const SAT_H = 36;
// Let go, it coasts on the throw like something in space, slowing to a near stop as the momentum fades. Only then
// does the orbit's pull come in and draw it home, easing out: the closer it gets the slower it goes, so it settles
// into place instead of swinging past.
const DRIFT = 0.4; // seconds for the throw's momentum to fade (time constant)
const HOLD = 0.7; // seconds after letting go before the orbit starts pulling, by when most of the throw is spent
const PULL_IN = 0.6; // seconds for the pull home to build up after that
const HOME = 0.5; // seconds: how quickly the gap to the orbit closes once the pull is in (time constant)
const SPIN_FADE = 0.5; // seconds for a tumble to die down
const TURN_HOME = 0.5; // and for it to turn back to the orbit's angle
const FLIP = 0.9; // seconds for the somersault a tap gives it
const MAX_THROW = 2000; // px per second
const LAND_AFTER = 8; // seconds: however it is doing by then, it settles back on its orbit

export const satelliteColors = {
  '--vector-globe-deep': DEFAULT_COLORS.deep,
  '--vector-globe-ocean': DEFAULT_COLORS.ocean,
  '--vector-globe-light': DEFAULT_COLORS.light,
  '--vector-globe-cloud': DEFAULT_COLORS.cloud,
  '--vector-globe-body': DEFAULT_COLORS.body,
} as CSSProperties;

export function SatelliteArt() {
  return (
    <svg viewBox="0 0 64 48" className="pointer-events-none h-full w-full" fill="none">
      <g stroke="rgb(var(--vector-globe-deep))" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M21 26h23" />
        <path d="m3 19 17-3 3 17-17 3zm38-6 17-3 3 17-17 3z" fill="rgb(var(--vector-globe-ocean))" />
        <path d="m5 21 13-2 2 12-13 2zm38-6 13-2 2 12-13 2z" fill="rgb(var(--vector-globe-light))" />
        <path d="m10 20 2 12m2-13 2 12M6 25l13-2M7 29l13-2m27-13 2 12m2-13 2 12m-9-7 13-2m-12 6 13-2" stroke="rgb(var(--vector-globe-ocean))" strokeWidth="1" />
        <path d="m24 19 10-2 7 7-2 13-11 2-6-7z" fill="rgb(var(--vector-globe-body))" />
        <path d="m24 19 7 7 10-2-7-7z" fill="rgb(var(--vector-globe-cloud))" />
        <path d="m31 26 10-2-2 13-11 2z" fill="rgb(var(--vector-globe-light))" />
        <path d="m31 26-3 13m4-22 1-6" />
        <path d="m26 8 13-2c0 5-3 8-6 8s-6-2-7-6Z" fill="rgb(var(--vector-globe-cloud))" />
        <path d="m33 9 3-6m-1 0h2" strokeLinecap="round" />
      </g>
      <path d="M25 27h2v2h-2zm1 5h2v2h-2zm7-3h2v2h-2zm2 4h2v2h-2z" fill="rgb(var(--vector-globe-ocean))" opacity="0.65" />
    </svg>
  );
}

/**
 * Press the satellite to pick it up, drag it about, and let go: it drifts off with the throw, tumbling, then glides
 * back to the point on its orbit it has reached by then (the orbit keeps going while it is away), slowing as it
 * arrives. A tap without a drag makes it hop and somersault. While it is off its orbit a copy fixed to the page (the
 * flyer) is shown instead, since the footer clips anything that leaves it; the copy is laid exactly over the real
 * one when they swap, so there is no jump.
 */
function useThrowableSatellite(
  satelliteRef: React.RefObject<HTMLDivElement | null>,
  flyerRef: React.RefObject<HTMLDivElement | null>,
  ready: boolean,
) {
  useEffect(() => {
    const satellite = satelliteRef.current;
    const flyer = flyerRef.current;
    if (!ready || !satellite || !flyer) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let mode: 'orbit' | 'held' | 'free' = 'orbit';
    // While held: where it is on the page. Once let go: how far it is from its orbit spot, so it follows the spot
    // as the orbit carries on, and the gap is all that has to close.
    let x = 0;
    let y = 0;
    let vx = 0; // what is left of the throw, px per second
    let vy = 0;
    let angle = 0; // degrees; once let go, the turn away from the orbit's
    let spin = 0; // degrees per second
    let scale = 1;
    let held = { id: -1, offsetX: 0, offsetY: 0, startX: 0, startY: 0, moved: false };
    let trail: { x: number; y: number; t: number }[] = [];
    let frame = 0;
    let last = 0;
    let freedAt = 0; // when it was let go, performance.now() time
    let flipAt = -Infinity; // when a tap started a somersault

    /** Where the satellite is on its orbit right now, in viewport pixels, with its turn, size and fade */
    const orbitSpot = () => {
      const box = satellite.getBoundingClientRect();
      const style = getComputedStyle(satellite);
      const m = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
      return {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        angle: (Math.atan2(m.b, m.a) * 180) / Math.PI,
        scale: Math.hypot(m.a, m.b) || 1,
        opacity: Number(style.opacity),
      };
    };

    const paint = (px: number, py: number, turn: number, opacity: number) => {
      flyer.style.transform = `translate(${px - SAT_W / 2}px, ${py - SAT_H / 2}px) rotate(${turn}deg) scale(${scale})`;
      flyer.style.opacity = String(opacity);
    };

    const land = () => {
      mode = 'orbit';
      cancelAnimationFrame(frame);
      frame = 0;
      flyer.style.display = 'none';
      satellite.style.visibility = '';
    };

    /** Speed of the pointer over the last moment */
    const trailSpeed = () => {
      if (trail.length < 2) return { x: 0, y: 0 };
      const first = trail[0];
      const end = trail[trail.length - 1];
      const dt = Math.max(16, end.t - first.t) / 1000;
      return { x: (end.x - first.x) / dt, y: (end.y - first.y) / dt };
    };

    /** How far through a tap's somersault it is (1 when done or none), and the turn that adds: one whole turn, easing in and out */
    const somersault = () => {
      const flipped = Math.min(1, (performance.now() - flipAt) / (FLIP * 1000));
      const flip = flipped < 1 ? -360 * (flipped < 0.5 ? 4 * flipped ** 3 : 1 - (-2 * flipped + 2) ** 3 / 2) : 0;
      return { flipped, flip };
    };

    // Turns are the same every 360 degrees: keep the gap between -180 and 180, so it turns back the short way
    const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

    const step = (time: number) => {
      const passed = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
      last = time;
      const spot = orbitSpot();

      if (mode === 'held') {
        // Swings a little with the drag, like something hanging from the finger, and is lifted slightly bigger
        const swing = Math.max(-30, Math.min(30, trailSpeed().x * 0.02));
        const ease = 1 - Math.exp(-passed / 0.12);
        angle += (spot.angle + swing - angle) * ease;
        scale += (spot.scale * 1.15 - scale) * ease;
        paint(x, y, angle, 1);
        frame = requestAnimationFrame(step);
        return;
      }

      // The throw plays out first; the pull home only builds up once it has nearly stopped
      const since = (performance.now() - freedAt) / 1000;
      const ramp = Math.max(0, Math.min(1, (since - HOLD) / PULL_IN));
      const pull = (ramp * ramp * (3 - 2 * ramp)) / HOME;
      const turnPull = (ramp * ramp * (3 - 2 * ramp)) / TURN_HOME;

      const { flipped, flip } = somersault();

      for (let left = passed; left > 0; left -= 1 / 120) {
        const dt = Math.min(left, 1 / 120);
        vx *= Math.exp(-dt / DRIFT);
        vy *= Math.exp(-dt / DRIFT);
        x = (x + vx * dt) * Math.exp(-dt * pull);
        y = (y + vy * dt) * Math.exp(-dt * pull);
        spin *= Math.exp(-dt / SPIN_FADE);
        angle = (angle + spin * dt) * Math.exp(-dt * turnPull);
        if (Math.abs(spin) < 90) angle = wrap(angle);
      }
      scale += (spot.scale - scale) * (1 - Math.exp(-passed / 0.3));

      const distance = Math.hypot(x, y);
      const settled = distance < 0.6 && Math.hypot(vx, vy) < 3 && Math.abs(angle) < 1 && Math.abs(spin) < 5 && flipped >= 1;
      if (settled || since > LAND_AFTER) return land();
      // Coming home behind the globe, it fades as the real one would
      paint(spot.x + x, spot.y + y, spot.angle + angle + flip, spot.opacity + (1 - spot.opacity) * Math.min(1, distance / 60));
      frame = requestAnimationFrame(step);
    };

    const run = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };

    const onPress = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const spot = orbitSpot();
      if (mode === 'orbit') {
        if (spot.opacity < 0.4) return; // round the back of the globe: leave it be
        ({ x, y, angle, scale } = spot);
        satellite.style.visibility = 'hidden';
        flyer.style.display = 'block';
        paint(x, y, angle, 1);
      } else if (mode === 'free') {
        // Caught in flight: back to page positions, keeping any somersault's turn where it is
        x += spot.x;
        y += spot.y;
        angle += spot.angle + somersault().flip;
        flipAt = -Infinity;
      }
      vx = vy = spin = 0;
      e.preventDefault();
      e.stopPropagation();
      mode = 'held';
      markTried('satellite');
      held = { id: e.pointerId, offsetX: e.clientX - x, offsetY: e.clientY - y, startX: e.clientX, startY: e.clientY, moved: false };
      trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
      try {
        flyer.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone (or was never real): the drag just will not follow it
      }
      flyer.style.cursor = 'grabbing';
      run();
    };

    const onMove = (e: PointerEvent) => {
      if (mode !== 'held' || e.pointerId !== held.id) return;
      x = e.clientX - held.offsetX;
      y = e.clientY - held.offsetY;
      if (Math.hypot(e.clientX - held.startX, e.clientY - held.startY) > 4) held.moved = true;
      trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
      trail = trail.filter((point) => e.timeStamp - point.t <= 100);
    };

    const onLetGo = (e: PointerEvent) => {
      if (mode !== 'held' || e.pointerId !== held.id) return;
      flyer.style.cursor = '';
      if (reducedMotion.matches) return land();

      // From here on it is measured from its orbit spot
      const spot = orbitSpot();
      x -= spot.x;
      y -= spot.y;
      angle = wrap(angle - spot.angle);
      mode = 'free';
      freedAt = performance.now();

      if (!held.moved) {
        // A tap: a little hop and a somersault
        vy = -320;
        flipAt = freedAt;
        return;
      }
      // Held still before letting go: it is just put down, not thrown
      const still = e.timeStamp - (trail[trail.length - 1]?.t ?? 0) > 80;
      const speed = still ? { x: 0, y: 0 } : trailSpeed();
      const fast = Math.hypot(speed.x, speed.y);
      const cap = fast > MAX_THROW ? MAX_THROW / fast : 1;
      vx = speed.x * cap;
      vy = speed.y * cap;
      spin = Math.max(-600, Math.min(600, vx * 0.2));
    };

    satellite.addEventListener('pointerdown', onPress);
    flyer.addEventListener('pointerdown', onPress);
    flyer.addEventListener('pointermove', onMove);
    flyer.addEventListener('pointerup', onLetGo);
    flyer.addEventListener('pointercancel', onLetGo);

    return () => {
      cancelAnimationFrame(frame);
      satellite.removeEventListener('pointerdown', onPress);
      flyer.removeEventListener('pointerdown', onPress);
      flyer.removeEventListener('pointermove', onMove);
      flyer.removeEventListener('pointerup', onLetGo);
      flyer.removeEventListener('pointercancel', onLetGo);
      flyer.style.display = 'none';
      satellite.style.visibility = '';
    };
  }, [satelliteRef, flyerRef, ready]);
}

export default function DitherGlobe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const satelliteRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<HTMLDivElement>(null);
  const flyerRef = useRef<HTMLDivElement>(null);
  const patternId = useId().replace(/:/g, '');
  // The flyer is portalled to <body>, which only exists once mounted
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useThrowableSatellite(satelliteRef, flyerRef, mounted);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const grab = grabRef.current;
    if (!canvas || !container || !grab) return;

    const context = canvas.getContext('2d');
    const texture = getWorldTexture();
    if (!context || !texture) return;

    let colors = readPalette(canvas);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let visible = true;
    let lastFrame = 0;
    let elapsed = 0;
    let lastStep = Number.NaN;
    let orbit: Animation | undefined;
    let count = 0;
    let positions = new Int32Array(0);
    let baseLongitude = new Float32Array(0);
    let rowOffsets = new Int32Array(0);
    let light = new Float32Array(0);
    let edge = new Float32Array(0);
    let threshold = new Float32Array(0);
    let image: ImageData | null = null;
    let pixels: Uint32Array | null = null;
    let open = 0; // how much of the globe is showing, see view()
    let spin = 0; // turn added by dragging, in radians
    let tilt = TILT;
    let glide = 0; // radians per millisecond left over from a flick
    let released = 0; // when the globe was last let go
    let shape = { width: 0, height: 0, radius: 0, centerY: 0 }; // the sphere in canvas pixels
    let held: { id: number; x: number; y: number; time: number; radius: number } | null = null;
    let redraw = 0;
    // The lean it rests at, standing up as the globe opens
    const restTilt = () => TILT + (OPEN_TILT - TILT) * Math.min(1, open);

    const build = (width: number, height: number, radius: number, centerY: number) => {
      const total = width * height;
      if (positions.length !== total) {
        positions = new Int32Array(total);
        baseLongitude = new Float32Array(total);
        rowOffsets = new Int32Array(total);
        light = new Float32Array(total);
        edge = new Float32Array(total);
        threshold = new Float32Array(total);
      }
      shape = { width, height, radius, centerY };
      const lean = Math.cos(tilt);
      const dip = Math.sin(tilt);

      let visiblePixels = 0;

      for (let row = 0; row < height; row++) {
        for (let column = 0; column < width; column++) {
          const x = (column - width / 2) / radius;
          const y = (centerY - row) / radius;
          const distance = x * x + y * y;
          if (distance >= 1) continue;

          const z = Math.sqrt(1 - distance);
          const latitude = Math.asin(Math.max(-1, Math.min(1, y * lean - z * dip)));
          const longitude = Math.atan2(x, y * dip + z * lean);

          positions[visiblePixels] = row * width + column;
          baseLongitude[visiblePixels] = longitude / TWO_PI + 1.5;
          rowOffsets[visiblePixels] =
            Math.min(MAP_H - 1, Math.floor((0.5 - latitude / Math.PI) * MAP_H)) * MAP_W;
          light[visiblePixels] = Math.max(0, Math.min(1, 0.22 + x * 0.4 + y * 0.06 + z * 0.4));
          edge[visiblePixels] = Math.min(1, z * 3.5);
          threshold[visiblePixels] = (BAYER[(row % 4) * 4 + (column % 4)] + 0.5) / 16;
          visiblePixels++;
        }
      }

      count = visiblePixels;
      if (!image || image.width !== width || image.height !== height) {
        image = context.createImageData(width, height);
        pixels = new Uint32Array(image.data.buffer);
      }
    };

    const draw = () => {
      if (!image || !pixels || count === 0) return;
      pixels.fill(0);
      const shift = (SPIN_START + elapsed * SPIN + spin) / TWO_PI;

      for (let index = 0; index < count; index++) {
        const u = baseLongitude[index] + shift;
        const mapX = ((u - Math.floor(u)) * MAP_W) | 0;
        const mapIndex = rowOffsets[index] + mapX;
        const brightness = Math.min(0.99, light[index] * 0.8 + texture.detail[mapIndex]);
        const cutoff = threshold[index];
        if (cutoff > edge[index] * Math.min(1, 0.48 + brightness * 0.75)) continue;

        const flags = texture.flags[mapIndex];
        const shade = Math.floor(brightness * 3 + cutoff);
        const level = flags & 1 ? Math.min(2, Math.max(1, shade + 1)) : Math.min(1, shade);
        pixels[positions[index]] = colors[level];
      }

      context.putImageData(image, 0, 0);
    };

    const updateOrbit = () => {
      if (!orbit) return;
      if (reducedMotion.matches) {
        orbit.pause();
        orbit.currentTime = 0;
      } else if (visible && !document.hidden) {
        orbit.play();
      } else {
        orbit.pause();
      }
    };

    const tick = (time: number) => {
      if (!visible || document.hidden || reducedMotion.matches) {
        frame = 0;
        lastFrame = 0;
        return;
      }

      const passed = lastFrame ? Math.min(time - lastFrame, MAX_STEP_MS) : 0;
      lastFrame = time;
      if (!held) {
        elapsed += passed;
        spin += glide * passed;
        glide *= Math.exp(-passed / GLIDE_MS);
      }
      const rest = restTilt();
      const righting = !held && tilt !== rest && time - released > UPRIGHT_AFTER_MS;
      if (righting) {
        tilt = Math.abs(rest - tilt) < 0.003 ? rest : tilt + (rest - tilt) * (1 - Math.exp(-passed / UPRIGHT_MS));
        build(shape.width, shape.height, shape.radius, shape.centerY);
      }
      const step = Math.floor((SPIN_START + elapsed * SPIN + spin) / TWO_PI * MAP_W * STEPS_PER_MAP_PIXEL);
      if (step !== lastStep || righting) {
        lastStep = step;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };

    const update = () => {
      updateOrbit();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      if (!visible || document.hidden) return;
      if (reducedMotion.matches) draw();
      else frame = requestAnimationFrame(tick);
    };

    const resize = () => {
      const bounds = container.getBoundingClientRect();
      const resolution = Math.max(PIXEL_SIZE, bounds.width / MAX_CANVAS_WIDTH);
      const width = Math.max(1, Math.round(bounds.width / resolution));
      const height = Math.max(1, Math.round(bounds.height / resolution));
      canvas.width = width;
      canvas.height = height;
      const sphere = view(bounds.width, open);
      // The part that can be grabbed: a circle exactly over the sphere
      Object.assign(grab.style, {
        left: `${bounds.width / 2 - sphere.radius}px`,
        top: `${sphere.centerY - sphere.radius}px`,
        width: `${sphere.radius * 2}px`,
        height: `${sphere.radius * 2}px`,
        // Closed: up and down still scrolls the page. Open: the globe takes every direction.
        touchAction: open ? 'none' : 'pan-y',
      });
      if (width > 1 && height > 1) build(width, height, sphere.radius / resolution, sphere.centerY / resolution);
      else count = 0;

      const resumeAt = Number(orbit?.currentTime ?? 0);
      orbit?.cancel();
      orbit = satelliteRef.current?.animate(satelliteOrbit(bounds.width, open), {
        duration: 32000,
        iterations: Infinity,
        easing: 'linear',
      });
      if (orbit) orbit.currentTime = resumeAt;
      updateOrbit();
      lastStep = Number.NaN;
      if (visible) draw();
    };

    // --- Drag to spin, and to tilt once the globe is open --------------------------------------------------------
    const repaint = () => {
      if (redraw) return;
      redraw = requestAnimationFrame(() => {
        redraw = 0;
        draw();
      });
    };

    const onGrab = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      grab.setPointerCapture(e.pointerId);
      grab.style.cursor = 'grabbing';
      glide = 0;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, radius: grab.offsetWidth / 2 };
    };

    const onDrag = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const turn = -(e.clientX - held.x) / held.radius;
      const lean = opened ? -(e.clientY - held.y) / held.radius : 0;
      spin += turn;
      glide = turn / Math.max(8, e.timeStamp - held.time);
      held = { ...held, x: e.clientX, y: e.clientY, time: e.timeStamp };
      if (lean) {
        tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt + lean));
        build(shape.width, shape.height, shape.radius, shape.centerY);
      }
      repaint();
    };

    const onDrop = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      // Held still before letting go, or less motion wanted: no glide
      if (e.timeStamp - held.time > 80 || reducedMotion.matches) glide = 0;
      held = null;
      released = e.timeStamp;
      grab.style.cursor = '';
    };

    grab.addEventListener('pointerdown', onGrab);
    grab.addEventListener('pointermove', onDrag);
    grab.addEventListener('pointerup', onDrop);
    grab.addEventListener('pointercancel', onDrop);

    // --- Pull past the end of the page to open the whole globe -------------------------------------------------
    let target = 0;
    let opened = false;
    let easing = 0;
    let pull = 0;
    let lastWheel = 0;
    let wheelFromEnd = false;
    let settle = 0;
    let touchStart: number | null = null;
    let pinned = false; // keep the end of the page in view while the globe grows

    const atEnd = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;

    const apply = (next: number) => {
      const dragged = tilt - restTilt();
      open = next;
      // Folding back lets go of whatever a drag added
      tilt = restTilt() + (opened ? dragged : dragged * Math.min(1, next));
      // The height change is picked up by the ResizeObserver, which redraws
      container.style.height = open ? `${view(container.clientWidth, open).height}px` : '';
    };

    const moveTo = (next: number) => {
      target = next;
      cancelAnimationFrame(easing);
      // It grows downwards, so without this the movement would happen below the screen
      const pin = () => pinned && window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      if (reducedMotion.matches) {
        apply(target);
        return void pin();
      }
      let previous = performance.now();
      const step = (time: number) => {
        const k = 1 - Math.exp(-Math.max(0, time - previous) / 120);
        previous = time;
        const value = Math.abs(target - open) < 0.002 ? target : open + (target - open) * k;
        apply(value);
        pin();
        if (value !== target) easing = requestAnimationFrame(step);
      };
      easing = requestAnimationFrame(step);
    };

    const reveal = () => {
      hideHint('satellite'); // the whole planet comes up where the note sits
      opened = true;
      pinned = true;
      moveTo(1);
    };

    /** A pull that is not long enough yet: it comes up a little, stiffer the further it gets */
    const give = (progress: number) => {
      if (reducedMotion.matches) return;
      pinned = true;
      moveTo(GIVE * (1 - (1 - progress) ** 2));
    };

    /** Let go too early: back to how it was */
    const springBack = () => {
      pull = 0;
      if (opened) return;
      pinned = false;
      if (target) moveTo(0);
    };

    const close = () => {
      opened = false;
      pinned = false;
      pull = 0;
      moveTo(0);
    };

    const onWheel = (e: WheelEvent) => {
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      // A gesture only counts if it began at the end: the momentum of a long scroll must not open it
      if (e.timeStamp - lastWheel > 200) wheelFromEnd = atEnd();
      lastWheel = e.timeStamp;
      if (opened) {
        if (delta < -20) close();
        return;
      }
      if (delta < 0) return springBack();
      if (!wheelFromEnd) return;
      pull += delta;
      if (pull >= WHEEL_PULL) reveal();
      else give(pull / WHEEL_PULL);
      // Stop scrolling and it drops back, and the count starts again
      window.clearTimeout(settle);
      settle = window.setTimeout(springBack, 450);
    };

    const onTouchStart = (e: TouchEvent) => {
      // A finger on the satellite is throwing it, not pulling the page
      if ((e.target as Element | null)?.closest?.('[data-satellite]')) return void (touchStart = null);
      // A finger on the open globe is turning it, not asking to close it
      if (opened && e.target === grab) return void (touchStart = null);
      touchStart = opened || atEnd() ? e.touches[0].clientY : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchStart === null) return;
      const distance = touchStart - e.touches[0].clientY; // positive: finger moving up, scrolling down
      if (opened) {
        if (distance < -70) close();
      } else if (distance >= TOUCH_PULL) reveal();
      else if (distance > 0) give(distance / TOUCH_PULL);
      else springBack();
    };
    const onTouchEnd = () => {
      touchStart = null;
      springBack();
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);

    const restyle = () => {
      colors = readPalette(canvas);
      lastStep = Number.NaN;
      if (visible) draw();
    };

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      // Scrolled away: fold it back while nobody is looking
      if (!visible && opened) {
        opened = false;
        pinned = false;
        cancelAnimationFrame(easing);
        target = 0;
        apply(0);
      }
      update();
    });
    const resizeObserver = new ResizeObserver(resize);
    const themeObserver = new MutationObserver(restyle);
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');

    resizeObserver.observe(container);
    intersection.observe(container);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme'],
    });
    scheme.addEventListener('change', restyle);
    reducedMotion.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    resize();

    return () => {
      orbit?.cancel();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(easing);
      cancelAnimationFrame(redraw);
      grab.removeEventListener('pointerdown', onGrab);
      grab.removeEventListener('pointermove', onDrag);
      grab.removeEventListener('pointerup', onDrop);
      grab.removeEventListener('pointercancel', onDrop);
      window.clearTimeout(settle);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      container.style.height = '';
      intersection.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      scheme.removeEventListener('change', restyle);
      reducedMotion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return (
    <div className="pointer-events-none relative z-10 flex w-full justify-center overflow-hidden" aria-hidden="true">
      <div
        ref={containerRef}
        className="relative aspect-[4/1] min-h-40 w-full max-w-5xl sm:min-h-52"
        style={{
          '--vector-globe-deep': DEFAULT_COLORS.deep,
          '--vector-globe-ocean': DEFAULT_COLORS.ocean,
          '--vector-globe-light': DEFAULT_COLORS.light,
          '--vector-globe-cloud': DEFAULT_COLORS.cloud,
          '--vector-globe-body': DEFAULT_COLORS.body,
        } as CSSProperties}
      >
        <div
          ref={satelliteRef}
          data-satellite=""
          className="pointer-events-auto absolute left-1/2 top-0 z-10 h-9 w-12 cursor-grab touch-none select-none"
          style={{ transform: 'translate(-120px, 12px) rotate(-28deg)' }}
        >
          <SatelliteArt />
        </div>

        <canvas ref={canvasRef} className="block h-full w-full" style={{ imageRendering: 'pixelated' }} />
        <div ref={grabRef} className="pointer-events-auto absolute cursor-grab select-none rounded-full" />

        <noscript>
          <svg viewBox="0 0 720 200" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <defs>
              <pattern id={patternId} width="4" height="4" patternUnits="userSpaceOnUse">
                <rect width="2" height="2" fill="rgb(var(--vector-globe-ocean))" />
                <rect x="2" y="2" width="2" height="2" fill="rgb(var(--vector-globe-light))" />
              </pattern>
            </defs>
            <circle cx="360" cy="532" r="490" fill={`url(#${patternId})`} />
          </svg>
        </noscript>
      </div>

      {mounted &&
        createPortal(
          <div
            ref={flyerRef}
            data-satellite=""
            aria-hidden="true"
            className="pointer-events-auto fixed left-0 top-0 z-[70] cursor-grab touch-none select-none"
            style={{ ...satelliteColors, display: 'none', width: SAT_W, height: SAT_H, willChange: 'transform' }}
          >
            <SatelliteArt />
          </div>,
          document.body,
        )}
    </div>
  );
}
