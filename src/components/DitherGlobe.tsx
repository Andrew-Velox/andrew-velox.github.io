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
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const DEFAULT_COLORS: Record<ColorName, string> = {
  deep: '19 54 103',
  ocean: '35 112 190',
  light: '169 220 249',
  cloud: '246 251 255',
  body: '226 232 240',
};

const PALETTE: ColorName[] = ['deep', 'ocean', 'light', 'cloud'];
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
      const clouds =
        Math.sin(longitude * 14 + Math.sin(latitude * 17) * 1.7) +
        Math.sin(latitude * 36 + longitude * 5) * 0.65 +
        Math.sin(longitude * 31 - latitude * 23) * 0.3 +
        Math.sin(longitude * 71 + latitude * 53) * 0.16;
      const terrain = Math.sin(longitude * 24) * Math.sin(latitude * 29) * 0.05;

      detail[index] =
        (isLand ? 0.12 + terrain : 0) +
        Math.max(0, Math.min(0.12, (clouds - 0.8) * 0.12));
      flags[index] = (isLand ? 1 : 0) | (clouds > 1.5 ? 2 : 0);
    }
  }

  worldTexture = { detail, flags };
  return worldTexture;
}

function geometry(width: number, height: number) {
  const radius = width * 0.68;
  const centerY = height + Math.sqrt(Math.max(0, radius * radius - (width * width) / 4));
  return { radius, centerY };
}

function satelliteOrbit(width: number, height: number): Keyframe[] {
  const { radius, centerY } = geometry(width, height);

  return Array.from({ length: 97 }, (_, index) => {
    const angle = (index / 96) * TWO_PI - 0.8;
    const depth = Math.cos(angle);
    const x = Math.sin(angle) * (width * 0.42);
    const y = height * (0.28 + Math.sin(angle) * 0.1 - depth * 0.16);
    const horizon = centerY - Math.sqrt(Math.max(0, radius * radius - x * x));
    const opacity = depth >= 0 ? 1 : Math.max(0, Math.min(1, (horizon - y - 6) / 18));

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
  const patternId = useId().replace(/:/g, '');

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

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

    const build = (width: number, height: number) => {
      const total = width * height;
      positions = new Int32Array(total);
      baseLongitude = new Float32Array(total);
      rowOffsets = new Int32Array(total);
      light = new Float32Array(total);
      edge = new Float32Array(total);
      threshold = new Float32Array(total);

      const { radius, centerY } = geometry(width, height);
      let visiblePixels = 0;

      for (let row = 0; row < height; row++) {
        for (let column = 0; column < width; column++) {
          const x = (column - width / 2) / radius;
          const y = (centerY - row) / radius;
          const distance = x * x + y * y;
          if (distance >= 1) continue;

          const z = Math.sqrt(1 - distance);
          const latitude = Math.asin(y * 0.66 - z * 0.75);
          const longitude = Math.atan2(x, y * 0.75 + z * 0.66);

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
      image = context.createImageData(width, height);
      pixels = new Uint32Array(image.data.buffer);
    };

    const draw = () => {
      if (!image || !pixels || count === 0) return;
      pixels.fill(0);
      const shift = (SPIN_START + elapsed * SPIN) / TWO_PI;

      for (let index = 0; index < count; index++) {
        const u = baseLongitude[index] + shift;
        const mapX = ((u - Math.floor(u)) * MAP_W) | 0;
        const mapIndex = rowOffsets[index] + mapX;
        const brightness = Math.min(0.99, light[index] * 0.8 + texture.detail[mapIndex]);
        const cutoff = threshold[index];
        if (cutoff > edge[index] * Math.min(1, 0.48 + brightness * 0.75)) continue;

        const flags = texture.flags[mapIndex];
        const shade = Math.floor(brightness * 3 + cutoff);
        const level =
          flags & 2 && light[index] > 0.58
            ? 3
            : flags & 1
              ? Math.min(2, Math.max(1, shade + 1))
              : Math.min(1, shade);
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

      if (lastFrame) elapsed += Math.min(time - lastFrame, MAX_STEP_MS);
      lastFrame = time;
      const step = Math.floor((SPIN_START + elapsed * SPIN) / TWO_PI * MAP_W * STEPS_PER_MAP_PIXEL);
      if (step !== lastStep) {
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
      if (width > 1 && height > 1) build(width, height);
      else count = 0;

      const resumeAt = Number(orbit?.currentTime ?? 0);
      orbit?.cancel();
      orbit = satelliteRef.current?.animate(satelliteOrbit(bounds.width, bounds.height), {
        duration: 32000,
        iterations: Infinity,
        easing: 'linear',
      });
      if (orbit) orbit.currentTime = resumeAt;
      updateOrbit();
      lastStep = Number.NaN;
      if (visible) draw();
    };

    const restyle = () => {
      colors = readPalette(canvas);
      lastStep = Number.NaN;
      if (visible) draw();
    };

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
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
