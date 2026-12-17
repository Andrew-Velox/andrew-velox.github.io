'use client';

// Recreates the reference site's blue dithered Earth and orbiting satellite for this portfolio footer.
import { useEffect, useId, useRef, type CSSProperties } from 'react';
import landPolygons from '../lib/ditherEarth.json';

type LandPolygon = [number, number][][];
type ColorName = 'deep' | 'ocean' | 'light' | 'cloud' | 'body';
type Texture = { detail: Float32Array; flags: Uint8Array };

const MAP_W = 720;
const MAP_H = 360;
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

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const DEFAULT_COLORS: Record<ColorName, string> = {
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

function getWorldTexture() {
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

export default function DitherGlobe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const satelliteRef = useRef<HTMLDivElement>(null);
  const grabRef = useRef<HTMLDivElement>(null);
  const patternId = useId().replace(/:/g, '');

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
          className="pointer-events-none absolute left-1/2 top-0 z-10 h-9 w-12"
          style={{ transform: 'translate(-120px, 12px) rotate(-28deg)' }}
        >
          <svg viewBox="0 0 64 48" className="h-full w-full" fill="none">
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
    </div>
  );
}
