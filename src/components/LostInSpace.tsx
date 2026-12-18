'use client';

// The 404 page: the two fours float in space and the zero is the footer's dithered Earth, with its satellite.
// Everything can be handled. Drag the planet to turn it. Pick up a four or the satellite and throw it: it coasts off
// like something in space, slows to a near stop, then drifts back to where it belongs.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { House } from 'lucide-react';
import { BAYER, DEFAULT_COLORS, MAP_H, MAP_W, SatelliteArt, getWorldTexture, satelliteColors } from './DitherGlobe';
import SketchAvatar from './SketchAvatar';
import { AVATAR_SKETCH } from '../data/avatarSketch';

const TWO_PI = Math.PI * 2;
const PIXEL = 2; // CSS pixels per dithered pixel, as in the footer globe

// Throwing: the same feel as the footer satellite, a little heavier for the digits
const TURN_HOME = 0.5;
const FLIP = 0.9;
const MAX_THROW = 2000;
const LAND_AFTER = 9;

// Globe
const REST_TILT = 0.32; // north pole leaning slightly towards us
const MAX_TILT = 1.3;
const GLIDE_MS = 520;
const UPRIGHT_AFTER_MS = 2500;
const AUTO_SPIN = 0.00012; // radians per millisecond

const channels = (value: string) => value.split(' ').map(Number) as [number, number, number];
const pack = ([r, g, b]: [number, number, number]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const GLOBE_COLORS = [DEFAULT_COLORS.deep, DEFAULT_COLORS.ocean, DEFAULT_COLORS.light].map((c) => pack(channels(c)));
// The fours are moon grey, so the planet stays the one thing with colour
const DIGIT_COLORS = [pack([34, 42, 58]), pack([112, 126, 148]), pack([222, 228, 238])];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** A dithered, extruded "4" drawn into `canvas`, lit from the upper right like the globe */
function paintDigit(canvas: HTMLCanvasElement, width: number, height: number, family: string) {
  const W = Math.max(8, Math.round(width / PIXEL));
  const H = Math.max(8, Math.round(height / PIXEL));
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext('2d');
  if (!context) return;

  const depth = Math.max(2, Math.round(H * 0.07)); // how far the extrusion runs, down and to the left
  const scratch = document.createElement('canvas');
  scratch.width = W;
  scratch.height = H;
  const ink = scratch.getContext('2d', { willReadFrequently: true });
  if (!ink) return;

  ink.font = `600 100px ${family}`;
  const m = ink.measureText('4');
  const glyphW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const glyphH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const roomW = W - depth - 2;
  const roomH = H - depth - 2;
  const f = Math.min(roomW / glyphW, roomH / glyphH);
  ink.font = `600 ${100 * f}px ${family}`;
  const x = depth + 1 + m.actualBoundingBoxLeft * f + (roomW - glyphW * f) / 2;
  const y = 1 + m.actualBoundingBoxAscent * f + (roomH - glyphH * f) / 2;

  const mask = (draw: () => void) => {
    ink.clearRect(0, 0, W, H);
    ink.fillStyle = 'white';
    draw();
    const data = ink.getImageData(0, 0, W, H).data;
    const out = new Uint8Array(W * H);
    for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] > 110 ? 1 : 0;
    return out;
  };
  const front = mask(() => ink.fillText('4', x, y));
  const side = mask(() => {
    for (let k = 1; k <= depth; k++) ink.fillText('4', x - k, y + k);
  });

  const image = context.createImageData(W, H);
  const pixels = new Uint32Array(image.data.buffer);
  const at = (c: number, r: number) => (c < 0 || r < 0 || c >= W || r >= H ? 0 : front[r * W + c]);

  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const i = r * W + c;
      const cutoff = (BAYER[(r % 4) * 4 + (c % 4)] + 0.5) / 16;
      const nx = c / W;
      const ny = r / H;
      if (front[i]) {
        let b = 0.4 + nx * 0.38 + (1 - ny) * 0.14;
        if (!at(c + 1, r) || !at(c, r - 1)) b += 0.3; // the lit rim
        else if (!at(c - 1, r) || !at(c, r + 1)) b -= 0.18; // the shaded rim
        pixels[i] = DIGIT_COLORS[clamp(Math.floor(b * 2.2 + cutoff), 1, 2)];
      } else if (side[i]) {
        const b = 0.12 + nx * 0.3 + (1 - ny) * 0.1;
        if (cutoff > 0.42 + b) continue; // the side is in shadow: let space show through it
        pixels[i] = DIGIT_COLORS[clamp(Math.floor(b * 2 + cutoff), 0, 1)];
      }
    }
  }
  context.putImageData(image, 0, 0);
}

type Tuning = { drift: number; hold: number; pullIn: number; home: number };
type Home = { x: number; y: number; angle: number; scale: number; opacity: number };

/** Something that can be picked up and thrown. Its position is kept as an offset from its home, which keeps moving. */
type Body = {
  el: HTMLElement;
  tune: Tuning;
  mode: 'home' | 'held' | 'free';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  lift: number; // 1, or a little bigger while held
  flipAt: number;
  freedAt: number;
  pointer: { id: number; x: number; y: number; ax: number; ay: number; sx: number; sy: number; moved: boolean };
  trail: { x: number; y: number; t: number }[];
};

const DIGIT_TUNE: Tuning = { drift: 0.55, hold: 0.8, pullIn: 0.7, home: 0.6 };
const SATELLITE_TUNE: Tuning = { drift: 0.4, hold: 0.7, pullIn: 0.6, home: 0.5 };

function makeBody(el: HTMLElement, tune: Tuning): Body {
  return {
    el,
    tune,
    mode: 'home',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
    lift: 1,
    flipAt: -Infinity,
    freedAt: 0,
    pointer: { id: -1, x: 0, y: 0, ax: 0, ay: 0, sx: 0, sy: 0, moved: false },
    trail: [],
  };
}

/** How far through a tap's somersault a body is, and the turn that adds */
function somersault(body: Body, now: number) {
  const t = Math.min(1, (now - body.flipAt) / (FLIP * 1000));
  const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  return { done: t >= 1, turn: t < 1 ? -360 * eased : 0 };
}

export default function LostInSpace() {
  const rootRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);
  const globeRef = useRef<HTMLCanvasElement>(null);
  const satelliteRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState('');

  useEffect(() => setPath(decodeURI(window.location.pathname)), []);

  useEffect(() => {
    const root = rootRef.current;
    const starsCanvas = starsRef.current;
    const row = rowRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    const globe = globeRef.current;
    const satellite = satelliteRef.current;
    const avatar = avatarRef.current;
    if (!root || !starsCanvas || !row || !left || !right || !globe || !satellite || !avatar) return;
    const stars2d = starsCanvas.getContext('2d');
    const globe2d = globe.getContext('2d');
    const texture = getWorldTexture();
    if (!stars2d || !globe2d || !texture) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Nothing behind the page should scroll while it is up
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    // --- Layout -----------------------------------------------------------------------------------------------
    let unit = 200; // the globe's diameter, in CSS pixels
    let digitW = 0;
    let digitH = 0;
    let gap = 0;
    // Me, adrift: the drawing's size, and the spot it floats around (relative to the row, like everything else)
    const [, , sketchW, sketchH] = AVATAR_SKETCH.viewBox.split(' ').map(Number);
    let avW = 0;
    let avH = 0;
    const avSpot = { x: 0, y: 0 };
    let family = getComputedStyle(document.body).fontFamily;

    // --- Stars ------------------------------------------------------------------------------------------------
    type Star = { x: number; y: number; size: number; alpha: number; depth: number; twinkle: number; phase: number; blue: boolean };
    let stars: Star[] = [];
    let streaks: { x: number; y: number; vx: number; vy: number; born: number; life: number }[] = [];
    let nextStreak = performance.now() + 4000;
    let viewW = 0;
    let viewH = 0;
    let dpr = 1;

    const seedStars = () => {
      const count = Math.round(clamp((viewW * viewH) / 5200, 120, 420));
      stars = Array.from({ length: count }, () => {
        const depth = Math.random() < 0.6 ? 0.25 : Math.random() < 0.7 ? 0.55 : 1;
        return {
          x: Math.random(),
          y: Math.random(),
          size: depth === 1 ? 2 : 1,
          alpha: 0.25 + Math.random() * 0.55 * depth + (depth === 1 ? 0.2 : 0),
          depth,
          twinkle: Math.random() < 0.3 ? 0.4 + Math.random() * 1.2 : 0,
          phase: Math.random() * TWO_PI,
          blue: Math.random() < 0.18,
        };
      });
    };

    const shootFrom = (x: number, y: number, now: number) => {
      const angle = Math.PI * (0.78 + Math.random() * 0.12); // heading down and to the left
      const speed = 900 + Math.random() * 500;
      streaks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.55, born: now, life: 700 + Math.random() * 300 });
    };

    // --- Globe ------------------------------------------------------------------------------------------------
    let res = 0;
    let count = 0;
    let positions = new Int32Array(0);
    let baseLongitude = new Float32Array(0);
    let rowOffsets = new Int32Array(0);
    let light = new Float32Array(0);
    let edge = new Float32Array(0);
    let threshold = new Float32Array(0);
    let image: ImageData | null = null;
    let pixels: Uint32Array | null = null;
    let tilt = REST_TILT;
    let turn = 0.6; // radians
    let glide = 0;
    let releasedAt = 0;
    let lastStep = Number.NaN;
    let spinning: { id: number; x: number; y: number; t: number } | null = null;

    const buildGlobe = () => {
      const size = res;
      const radius = size / 2 - 0.5;
      const total = size * size;
      if (positions.length !== total) {
        positions = new Int32Array(total);
        baseLongitude = new Float32Array(total);
        rowOffsets = new Int32Array(total);
        light = new Float32Array(total);
        edge = new Float32Array(total);
        threshold = new Float32Array(total);
      }
      const lean = Math.cos(tilt);
      const dip = Math.sin(tilt);
      let n = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const x = (c + 0.5 - size / 2) / radius;
          const y = (size / 2 - r - 0.5) / radius;
          const d = x * x + y * y;
          if (d >= 1) continue;
          const z = Math.sqrt(1 - d);
          const latitude = Math.asin(clamp(y * lean - z * dip, -1, 1));
          const longitude = Math.atan2(x, y * dip + z * lean);
          positions[n] = r * size + c;
          baseLongitude[n] = longitude / TWO_PI + 1.5;
          rowOffsets[n] = Math.min(MAP_H - 1, Math.floor((0.5 - latitude / Math.PI) * MAP_H)) * MAP_W;
          light[n] = clamp(0.22 + x * 0.4 + y * 0.06 + z * 0.4, 0, 1);
          edge[n] = Math.min(1, z * 3.5);
          threshold[n] = (BAYER[(r % 4) * 4 + (c % 4)] + 0.5) / 16;
          n++;
        }
      }
      count = n;
      if (!image || image.width !== size) {
        image = globe2d.createImageData(size, size);
        pixels = new Uint32Array(image.data.buffer);
      }
    };

    const drawGlobe = () => {
      if (!image || !pixels) return;
      pixels.fill(0);
      const shift = turn / TWO_PI;
      for (let i = 0; i < count; i++) {
        const u = baseLongitude[i] + shift;
        const mapIndex = rowOffsets[i] + (((u - Math.floor(u)) * MAP_W) | 0);
        const brightness = Math.min(0.99, light[i] * 0.8 + texture.detail[mapIndex]);
        const cutoff = threshold[i];
        if (cutoff > edge[i] * Math.min(1, 0.48 + brightness * 0.75)) continue;
        const shade = Math.floor(brightness * 3 + cutoff);
        const level = texture.flags[mapIndex] & 1 ? Math.min(2, Math.max(1, shade + 1)) : Math.min(1, shade);
        pixels[positions[i]] = GLOBE_COLORS[level];
      }
      globe2d.putImageData(image, 0, 0);
    };

    // --- Bodies -----------------------------------------------------------------------------------------------
    const fours = [makeBody(left, DIGIT_TUNE), makeBody(right, DIGIT_TUNE)];
    const sat = makeBody(satellite, SATELLITE_TUNE);
    const me = makeBody(avatar, DIGIT_TUNE);
    const bodies = [...fours, sat, me];

    // Pointer parallax: the scene leans a little towards where the pointer is, nearer things more
    const aim = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };

    let t0 = performance.now();
    const clock = () => (reducedMotion.matches ? 0 : (performance.now() - t0) / 1000);

    /** Where a four floats when left alone: a slow bob and sway, never in step with the other one */
    const digitHome = (index: number, t: number): Home => {
      const phase = index * 2.4;
      const side = index === 0 ? -1 : 1;
      return {
        x: Math.sin(t * 0.37 + phase) * unit * 0.025 - lean.x * 16,
        y: Math.sin(t * 0.52 + phase) * unit * 0.06 - lean.y * 12,
        angle: side * 4 + Math.sin(t * 0.29 + phase) * 4,
        scale: 1,
        opacity: 1,
      };
    };
    const globeBob = (t: number) => ({ x: -lean.x * 9, y: Math.sin(t * 0.43 + 1) * unit * 0.025 - lean.y * 7 });

    /** Where the satellite is on its orbit, relative to the row; the orbit is an ellipse tipped like the planet */
    const satelliteHome = (t: number): Home & { front: boolean } => {
      const g = globeBob(t);
      const cx = row.clientWidth / 2 + g.x;
      const cy = row.clientHeight / 2 + g.y;
      const R = unit / 2;
      const theta = (reducedMotion.matches ? 0.9 : t * (TWO_PI / 18)) + 0.9;
      const ex = Math.cos(theta) * R * 1.5;
      const ey = Math.sin(theta) * R * 0.34;
      const tip = (-14 * Math.PI) / 180;
      const x = ex * Math.cos(tip) - ey * Math.sin(tip);
      const y = ex * Math.sin(tip) + ey * Math.cos(tip) - R * 0.08;
      const depth = Math.sin(theta); // positive: in front of the planet
      const clearance = Math.hypot(x, y) - R;
      return {
        x: cx + x,
        y: cy + y,
        angle: -18 + Math.cos(theta) * 12,
        scale: clamp(R / 95, 0.7, 1.1) * (0.84 + depth * 0.16),
        opacity: depth >= 0 ? 1 : clamp((clearance - 6) / 18, 0, 1),
        front: depth >= 0,
      };
    };

    /** Where I float when left alone: a lazy loop and a slow tumble, nearer than the planet so I lean the most */
    const avatarHome = (t: number): Home => ({
      x: avSpot.x + Math.sin(t * 0.21) * unit * 0.07 - lean.x * 26,
      y: avSpot.y + Math.sin(t * 0.27 + 1) * unit * 0.09 - lean.y * 20,
      angle: 12 + Math.sin(t * 0.17) * 12,
      scale: 1,
      opacity: 1,
    });

    const homeOf = (body: Body, t: number): Home =>
      body === sat ? satelliteHome(t) : body === me ? avatarHome(t) : digitHome(fours.indexOf(body), t);

    const trailSpeed = (body: Body) => {
      const { trail } = body;
      if (trail.length < 2) return { x: 0, y: 0 };
      const a = trail[0];
      const b = trail[trail.length - 1];
      const dt = Math.max(16, b.t - a.t) / 1000;
      return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
    };

    const press = (body: Body) => (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = clock();
      const home = homeOf(body, t);
      if (body === sat && body.mode === 'home' && home.opacity < 0.4) return; // round the back of the planet
      e.preventDefault();
      e.stopPropagation();
      if (body.mode === 'free') {
        body.angle += somersault(body, performance.now()).turn;
        body.flipAt = -Infinity;
      }
      body.vx = body.vy = body.spin = 0;
      body.mode = 'held';
      // The point grabbed stays under the finger, wherever home floats off to meanwhile
      body.pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        ax: home.x + body.x - e.clientX,
        ay: home.y + body.y - e.clientY,
        sx: e.clientX,
        sy: e.clientY,
        moved: false,
      };
      body.trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
      try {
        body.el.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone: the drag just will not follow it
      }
      body.el.style.cursor = 'grabbing';
    };

    const move = (body: Body) => (e: PointerEvent) => {
      if (body.mode !== 'held' || e.pointerId !== body.pointer.id) return;
      body.pointer.x = e.clientX;
      body.pointer.y = e.clientY;
      if (Math.hypot(e.clientX - body.pointer.sx, e.clientY - body.pointer.sy) > 4) body.pointer.moved = true;
      body.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
      body.trail = body.trail.filter((p) => e.timeStamp - p.t <= 100);
    };

    const letGo = (body: Body) => (e: PointerEvent) => {
      if (body.mode !== 'held' || e.pointerId !== body.pointer.id) return;
      body.el.style.cursor = '';
      body.mode = 'free';
      body.freedAt = performance.now();
      body.angle = wrap(body.angle);
      if (reducedMotion.matches) {
        body.mode = 'home';
        body.x = body.y = body.angle = 0;
        return;
      }
      if (!body.pointer.moved) {
        // A tap: a little hop and a somersault
        body.vy = body === sat ? -320 : -220;
        body.flipAt = body.freedAt;
        return;
      }
      const still = e.timeStamp - (body.trail[body.trail.length - 1]?.t ?? 0) > 80;
      const speed = still ? { x: 0, y: 0 } : trailSpeed(body);
      const fast = Math.hypot(speed.x, speed.y);
      const cap = fast > MAX_THROW ? MAX_THROW / fast : 1;
      body.vx = speed.x * cap;
      body.vy = speed.y * cap;
      body.spin = clamp(body.vx * (body === sat ? 0.2 : 0.12), -600, 600);
    };

    const handlers = bodies.map((body) => {
      const h = { down: press(body), move: move(body), up: letGo(body) };
      body.el.addEventListener('pointerdown', h.down);
      body.el.addEventListener('pointermove', h.move);
      body.el.addEventListener('pointerup', h.up);
      body.el.addEventListener('pointercancel', h.up);
      return { body, h };
    });

    /** One step of a body's motion, then paint it */
    const advance = (body: Body, t: number, passed: number, now: number) => {
      const home = homeOf(body, t);
      const satellite = body === sat;
      const w = satellite ? 48 : body === me ? avW : digitW;
      const h = satellite ? 36 : body === me ? avH : digitH;
      let flip = 0;
      let opacity = home.opacity;

      if (body.mode === 'held') {
        body.x = body.pointer.x + body.pointer.ax - home.x;
        body.y = body.pointer.y + body.pointer.ay - home.y;
        const swing = clamp(trailSpeed(body).x * 0.02, -30, 30);
        const ease = 1 - Math.exp(-passed / 0.12);
        body.angle += (swing - body.angle) * ease;
        body.lift += (1.1 - body.lift) * ease;
        opacity = 1;
      } else if (body.mode === 'free') {
        const { drift, hold, pullIn, home: homeTime } = body.tune;
        const since = (now - body.freedAt) / 1000;
        const ramp = smooth(clamp((since - hold) / pullIn, 0, 1));
        const pull = ramp / homeTime;
        const turnPull = ramp / TURN_HOME;
        const s = somersault(body, now);
        flip = s.turn;
        for (let left = passed; left > 0; left -= 1 / 120) {
          const dt = Math.min(left, 1 / 120);
          body.vx *= Math.exp(-dt / drift);
          body.vy *= Math.exp(-dt / drift);
          body.x = (body.x + body.vx * dt) * Math.exp(-dt * pull);
          body.y = (body.y + body.vy * dt) * Math.exp(-dt * pull);
          body.spin *= Math.exp(-dt / 0.5);
          body.angle = (body.angle + body.spin * dt) * Math.exp(-dt * turnPull);
          if (Math.abs(body.spin) < 90) body.angle = wrap(body.angle);
        }
        body.lift += (1 - body.lift) * (1 - Math.exp(-passed / 0.3));
        const distance = Math.hypot(body.x, body.y);
        const settled =
          distance < 0.6 && Math.hypot(body.vx, body.vy) < 3 && Math.abs(body.angle) < 1 && Math.abs(body.spin) < 5 && s.done;
        if (settled || since > LAND_AFTER) {
          body.mode = 'home';
          body.x = body.y = body.angle = body.spin = 0;
          body.lift = 1;
          flip = 0;
        } else {
          // Coming home round the back of the planet, it fades as it would on its orbit
          opacity = home.opacity + (1 - home.opacity) * Math.min(1, distance / 60);
        }
      }

      const x = home.x + body.x;
      const y = home.y + body.y;
      const transform = `rotate(${home.angle + body.angle + flip}deg) scale(${home.scale * body.lift})`;
      if (satellite) {
        body.el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) ${transform}`;
        body.el.style.opacity = String(opacity);
        // Behind the planet on the far side of its orbit, in front of everything once picked up
        const sh = home as ReturnType<typeof satelliteHome>;
        body.el.style.zIndex = body.mode !== 'home' ? '30' : sh.front ? '20' : '1';
      } else if (body === me) {
        body.el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) ${transform}`;
        body.el.style.zIndex = body.mode === 'home' ? '12' : '25';
      } else {
        body.el.style.transform = `translate(${x}px, ${y}px) ${transform}`;
        body.el.style.zIndex = body.mode === 'home' ? '10' : '25';
      }
    };

    // --- Globe dragging ---------------------------------------------------------------------------------------
    const onGlobeDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try {
        globe.setPointerCapture(e.pointerId);
      } catch {
        // see above
      }
      globe.style.cursor = 'grabbing';
      glide = 0;
      spinning = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    };
    const onGlobeMove = (e: PointerEvent) => {
      if (!spinning || e.pointerId !== spinning.id) return;
      const radius = unit / 2;
      const dx = -(e.clientX - spinning.x) / radius;
      const dy = -(e.clientY - spinning.y) / radius;
      turn += dx;
      glide = dx / Math.max(8, e.timeStamp - spinning.t);
      spinning = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (dy) {
        tilt = clamp(tilt + dy, -MAX_TILT, MAX_TILT);
        buildGlobe();
      }
      lastStep = Number.NaN;
    };
    const onGlobeUp = (e: PointerEvent) => {
      if (!spinning || e.pointerId !== spinning.id) return;
      if (e.timeStamp - spinning.t > 80 || reducedMotion.matches) glide = 0;
      spinning = null;
      releasedAt = performance.now();
      globe.style.cursor = '';
    };
    globe.addEventListener('pointerdown', onGlobeDown);
    globe.addEventListener('pointermove', onGlobeMove);
    globe.addEventListener('pointerup', onGlobeUp);
    globe.addEventListener('pointercancel', onGlobeUp);

    // --- Background: the pointer leans the scene, a click sends a shooting star ----------------------------------
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      aim.x = clamp((e.clientX / viewW) * 2 - 1, -1, 1);
      aim.y = clamp((e.clientY / viewH) * 2 - 1, -1, 1);
    };
    const onBackground = (e: PointerEvent) => {
      if (e.target !== starsCanvas || reducedMotion.matches) return;
      shootFrom(e.clientX, e.clientY, performance.now());
    };
    root.addEventListener('pointermove', onPointerMove);
    root.addEventListener('pointerdown', onBackground);

    // --- Sizing -----------------------------------------------------------------------------------------------
    const resize = () => {
      viewW = root.clientWidth;
      viewH = root.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      starsCanvas.width = Math.round(viewW * dpr);
      starsCanvas.height = Math.round(viewH * dpr);
      if (!stars.length) seedStars();

      // The row is about 2.86 globes wide: as big as fits, up to 240
      unit = Math.round(clamp(Math.min((viewW - 40) / 2.86, viewH * 0.3), 88, 240) / PIXEL) * PIXEL;
      digitH = Math.round(unit * 1.12);
      digitW = Math.round(digitH * 0.74);
      gap = Math.round(unit * 0.1);

      row.style.width = `${digitW * 2 + unit + gap * 2}px`;
      row.style.height = `${digitH + unit * 0.3}px`;
      paintDigit(left, digitW, digitH, family);
      paintDigit(right, digitW, digitH, family);
      left.style.left = '0px';
      right.style.left = `${digitW + unit + gap * 2}px`;
      left.style.top = right.style.top = `${(digitH * 0.15) | 0}px`;

      res = unit / PIXEL;
      globe.width = globe.height = res;
      Object.assign(globe.style, {
        width: `${unit}px`,
        height: `${unit}px`,
        left: `${digitW + gap}px`,
        top: `${(row.clientHeight - unit) / 2}px`,
      });
      buildGlobe();
      lastStep = Number.NaN;

      // Me: beside the row where there is room, otherwise above its right end, kept clear of the top edge
      avW = Math.round(unit * 0.72);
      avH = Math.round((avW * sketchH) / sketchW);
      Object.assign(avatar.style, { width: `${avW}px`, height: `${avH}px` });
      const box = row.getBoundingClientRect();
      const side = (viewW - box.width) / 2;
      if (side > avW * 1.5) {
        avSpot.x = box.width + Math.min(side * 0.45, unit * 0.75);
        avSpot.y = row.clientHeight * 0.2;
      } else {
        avSpot.x = box.width - avW * 0.4;
        avSpot.y = Math.max(-avH * 0.6, -box.top + avH / 2 + 12);
      }
    };

    // --- The loop ---------------------------------------------------------------------------------------------
    let frame = 0;
    let last = 0;

    const drawStars = (now: number, t: number, passed: number) => {
      stars2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars2d.clearRect(0, 0, viewW, viewH);
      for (const s of stars) {
        if (!reducedMotion.matches) s.x -= (passed * s.depth * 4) / viewW; // a very slow drift, as if we were moving
        if (s.x < 0) s.x += 1;
        const px = (s.x * viewW - lean.x * 22 * s.depth + viewW) % viewW;
        const py = s.y * viewH - lean.y * 16 * s.depth;
        const twinkle = s.twinkle && !reducedMotion.matches ? 0.65 + 0.35 * Math.sin(t * s.twinkle * 2 + s.phase) : 1;
        stars2d.globalAlpha = s.alpha * twinkle;
        stars2d.fillStyle = s.blue ? 'rgb(169 220 249)' : 'rgb(236 240 246)';
        stars2d.fillRect(Math.round(px), Math.round(py), s.size, s.size);
      }

      if (!reducedMotion.matches && now > nextStreak) {
        shootFrom(viewW * (0.35 + Math.random() * 0.65), viewH * Math.random() * 0.35, now);
        nextStreak = now + 7000 + Math.random() * 9000;
      }
      streaks = streaks.filter((s) => now - s.born < s.life);
      for (const s of streaks) {
        const age = (now - s.born) / 1000;
        const life = (now - s.born) / s.life;
        const hx = s.x + s.vx * age;
        const hy = s.y + s.vy * age;
        const tail = Math.min(age, 0.12);
        const tx = hx - s.vx * tail;
        const ty = hy - s.vy * tail;
        const fade = life < 0.2 ? life / 0.2 : 1 - (life - 0.2) / 0.8;
        const gradient = stars2d.createLinearGradient(hx, hy, tx, ty);
        gradient.addColorStop(0, 'rgba(236, 240, 246, 0.9)');
        gradient.addColorStop(1, 'rgba(236, 240, 246, 0)');
        stars2d.globalAlpha = Math.max(0, fade);
        stars2d.strokeStyle = gradient;
        stars2d.lineWidth = 1.5;
        stars2d.beginPath();
        stars2d.moveTo(hx, hy);
        stars2d.lineTo(tx, ty);
        stars2d.stroke();
      }
      stars2d.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const passed = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const t = clock();
      const k = 1 - Math.exp(-passed / 0.6);
      lean.x += (aim.x - lean.x) * k;
      lean.y += (aim.y - lean.y) * k;

      drawStars(now, t, passed);

      // The planet: turning by itself, plus what a flick left over
      if (!spinning) {
        const ms = passed * 1000;
        if (!reducedMotion.matches) turn += AUTO_SPIN * ms;
        turn += glide * ms;
        glide *= Math.exp(-ms / GLIDE_MS);
        if (tilt !== REST_TILT && now - releasedAt > UPRIGHT_AFTER_MS) {
          tilt = Math.abs(REST_TILT - tilt) < 0.003 ? REST_TILT : tilt + (REST_TILT - tilt) * (1 - Math.exp(-ms / 450));
          buildGlobe();
          lastStep = Number.NaN;
        }
      }
      const step = Math.floor((turn / TWO_PI) * MAP_W * 4);
      if (step !== lastStep) {
        lastStep = step;
        drawGlobe();
      }
      const g = globeBob(t);
      globe.style.transform = `translate(${g.x}px, ${g.y}px)`;

      for (const body of bodies) advance(body, t, passed, now);
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(frame);
      else start();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    resize();
    t0 = performance.now();
    start();
    // The fours are drawn with the page's font, which may still be on its way
    document.fonts?.ready.then(() => {
      family = getComputedStyle(document.body).fontFamily;
      if (digitW) {
        paintDigit(left, digitW, digitH, family);
        paintDigit(right, digitW, digitH, family);
      }
    });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      document.documentElement.style.overflow = overflow;
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerdown', onBackground);
      globe.removeEventListener('pointerdown', onGlobeDown);
      globe.removeEventListener('pointermove', onGlobeMove);
      globe.removeEventListener('pointerup', onGlobeUp);
      globe.removeEventListener('pointercancel', onGlobeUp);
      for (const { body, h } of handlers) {
        body.el.removeEventListener('pointerdown', h.down);
        body.el.removeEventListener('pointermove', h.move);
        body.el.removeEventListener('pointerup', h.up);
        body.el.removeEventListener('pointercancel', h.up);
      }
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="keep-colors fixed inset-0 z-[100] overflow-hidden bg-[#05070b] text-white"
      style={{ touchAction: 'none' }}
    >
      <canvas ref={starsRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

      <main className="pointer-events-none relative flex h-full flex-col items-center justify-center px-6">
        <h1 className="sr-only">404, page not found</h1>

        <div ref={rowRef} className="relative shrink-0 select-none" aria-hidden="true">
          <canvas
            ref={leftRef}
            className="pointer-events-auto absolute cursor-grab touch-none"
            style={{ imageRendering: 'pixelated', zIndex: 10 }}
          />
          <canvas
            ref={globeRef}
            className="pointer-events-auto absolute z-[15] cursor-grab touch-none rounded-full"
            style={{ imageRendering: 'pixelated' }}
          />
          <canvas
            ref={rightRef}
            className="pointer-events-auto absolute cursor-grab touch-none"
            style={{ imageRendering: 'pixelated', zIndex: 10 }}
          />
          <div
            ref={satelliteRef}
            className="pointer-events-auto absolute left-0 top-0 h-9 w-12 cursor-grab touch-none"
            style={{ ...satelliteColors, willChange: 'transform' }}
          >
            <SatelliteArt />
          </div>
          <div
            ref={avatarRef}
            className="pointer-events-auto absolute left-0 top-0 cursor-grab touch-none"
            style={{ willChange: 'transform' }}
          >
            <SketchAvatar
              label="Drawing of Mohabbat, floating in space"
              className="block h-full w-full text-white/90 [--sketch-weight:1.7] sm:[--sketch-weight:1.4]"
            />
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center text-center sm:mt-12">
          <p className="font-serif text-2xl italic text-white sm:text-3xl">This page drifted out of orbit</p>
          <p className="mt-3 text-balance text-sm text-white/55">
            Spin the planet, throw the fours (or me), then head back home
          </p>

          <Link
            href="/"
            className="pointer-events-auto mt-8 inline-flex h-10 items-center gap-2 rounded-lg bg-white/90 px-4 text-sm font-medium text-black transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            <House className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Back home
          </Link>
        </div>
      </main>

      {path && (
        <p className="pointer-events-none absolute inset-x-0 bottom-24 flex items-center sm:bottom-6 justify-center gap-2 px-6 font-mono text-xs text-white/35">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-300/70" aria-hidden="true" />
          <span className="truncate">{path}</span>
          <span className="shrink-0">· no signal</span>
        </p>
      )}
    </div>
  );
}
