"use client";

import { useCallback, useEffect, useRef } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { useSeason } from "../providers/SeasonProvider";
import { SEASON_META, type Season } from "../../lib/season";
import { AJISAI, MOMIJI, SAKURA, TSUBAKI, drawCamellia, drawFloret, maplePath, petalPath } from "../../lib/shapes";
import { sound } from "../../lib/sound";
import { afterLoadIdle } from "../../lib/idle";
import { POND_CLASS, POND_STYLE, PondWaves } from "./pond-shell";
import SeasonParticles, { type Landing } from "./season-particles";
import { Water } from "./water";
import { DRAGON, SEGMENTS, TAU, drawKoi, makeBlobs, makeKoi, rand, type Koi } from "./koi-draw";
import Branch from "./branch";

interface Food {
  x: number;
  y: number;
  age: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  max: number;
  life: number;
}

type FloaterKind = "pad" | "lotus" | "petal" | "leaf" | "greenleaf" | "floret" | "camellia" | "snow" | "ice";

interface Floater {
  kind: FloaterKind;
  x: number;
  y: number;
  r: number;
  rot: number;
  vx: number;
  vy: number;
  vr: number;
  /** 0→1 while it drops onto the water; ripples when it lands. */
  land: number;
  /** 1→0 as it melts or sinks away. */
  life: number;
  /** Frames left before it starts to fade. Unset for things that stay. */
  ttl?: number;
  color: string;
  /** Lily pads are rooted: waves rock them, then they drift back. */
  anchor?: { x: number; y: number };
}

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

/** Pellets one fish must eat before it climbs the waterfall. */
const DRAGON_MEALS = 12;
/** Food lifetime, in 60fps frames. */
const FOOD_LIFE = 600;
/** Most fallen things on the water at once, on top of the seeded ones. */
const MAX_FALLEN = 8;
/** Clicks on these (inside `children`) must not feed the fish. */
const CONTROLS = "a, button, input, select, textarea, label, summary";

const angleDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
};
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
const pondScale = (width: number) => Math.min(1, Math.max(0.7, width / 720));
const isControl = (target: EventTarget) => target instanceof Element && target.closest(CONTROLS) !== null;

function applyDragon(koi: Koi) {
  koi.dragon = true;
  koi.pattern = DRAGON;
  koi.blobs = makeBlobs(DRAGON);
  koi.len *= 1.15;
  koi.base *= 1.25;
}

function seedFloaters(season: Season, width: number, height: number): Floater[] {
  const scale = pondScale(width);
  const base = { rot: 0, vx: 0, vy: 0, vr: 0, land: 1, life: 1 };
  const padSpots: [number, number][] = [[0.6, 0.3], [0.72, 0.74], [0.42, 0.72], [0.27, 0.42]];
  const pads = { spring: 3, summer: 4, autumn: 2, winter: 0 }[season];

  const list: Floater[] = padSpots.slice(0, pads).map(([fx, fy], i) => ({
    ...base,
    kind: season === "summer" && i === 0 ? "lotus" : "pad",
    x: fx * width,
    y: fy * height,
    r: rand(11, 16) * scale,
    rot: rand(0, TAU),
    color: "",
    anchor: { x: fx * width, y: fy * height },
  }));

  const drifting = (kind: FloaterKind, colors: string[], n: number, [min, max]: [number, number]) => {
    for (let i = 0; i < n; i++) {
      list.push({
        ...base,
        kind,
        x: rand(0, width),
        y: rand(0, height),
        r: rand(min, max) * scale,
        rot: rand(0, TAU),
        vx: rand(-0.06, 0.06),
        vy: rand(-0.04, 0.04),
        vr: rand(-0.004, 0.004),
        color: colors[i % colors.length],
      });
    }
  };
  if (season === "spring") drifting("petal", SAKURA, 6, [2.6, 3.6]);
  if (season === "autumn") drifting("leaf", MOMIJI, 6, [5, 7]);
  // Early summer: hydrangea florets. Deep winter: whole camellia blossoms,
  // which fall intact and float, the classic winter picture.
  if (season === "summer") drifting("floret", AJISAI, 7, [4, 5.2]);
  if (season === "winter") {
    drifting("camellia", TSUBAKI, 3, [7.5, 9.5]);
    list.push({ ...base, kind: "ice", x: width * 0.66, y: height * 0.38, r: 60 * scale, color: "#FFFFFF" });
    list.push({ ...base, kind: "ice", x: width * 0.3, y: height * 0.7, r: 44 * scale, color: "#FFFFFF" });
  }
  return list;
}

const padColor = (season: Season | null, dark: boolean) =>
  season === "autumn" ? (dark ? "#6E6838" : "#A39A55") : dark ? "#3F6048" : "#6F9B63";

function drawFloater(ctx: CanvasRenderingContext2D, f: Floater, dark: boolean, season: Season | null, lowPower: boolean) {
  const ease = 1 - Math.pow(1 - f.land, 3);
  const scale = 1 + (1 - ease) * 0.9;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.max(0, Math.min(1, ease * 1.2) * f.life);

  if (f.kind === "pad" || f.kind === "lotus") {
    ctx.fillStyle = padColor(season, dark);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, f.r, 0.28, TAU - 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark ? "rgba(255,255,255,0.12)" : "rgba(30,50,30,0.2)";
    ctx.lineWidth = 0.6;
    for (let a = 0.8; a < TAU - 0.5; a += 0.9) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * f.r * 0.85, Math.sin(a) * f.r * 0.85);
      ctx.stroke();
    }
    if (f.kind === "lotus") {
      ctx.fillStyle = "#F2A7BB";
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * f.r * 0.32, Math.sin(a) * f.r * 0.32, f.r * 0.36, f.r * 0.15, a, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "#F2D06B";
      ctx.beginPath();
      ctx.arc(0, 0, f.r * 0.16, 0, TAU);
      ctx.fill();
    }
  } else if (f.kind === "petal") {
    ctx.scale(f.r, f.r);
    ctx.fillStyle = f.color;
    ctx.fill(petalPath());
  } else if (f.kind === "leaf") {
    ctx.scale(f.r, f.r);
    ctx.fillStyle = f.color;
    ctx.fill(maplePath());
  } else if (f.kind === "greenleaf") {
    ctx.scale(f.r, f.r);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1, 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 0.08;
    ctx.beginPath();
    ctx.moveTo(-0.95, 0);
    ctx.lineTo(0.95, 0);
    ctx.stroke();
  } else if (f.kind === "floret") {
    ctx.scale(f.r, f.r);
    drawFloret(ctx, f.color);
  } else if (f.kind === "camellia") {
    ctx.scale(f.r, f.r);
    // Canvas shadows are costly, so slower devices go without.
    if (!lowPower) {
      ctx.shadowColor = dark ? "rgba(0,0,0,0.5)" : "rgba(30,50,50,0.25)";
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
    }
    drawCamellia(ctx, f.color);
  } else if (f.kind === "snow") {
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(0, 0, f.r, 0, TAU);
    ctx.fill();
  } else if (f.kind === "ice") {
    ctx.globalAlpha = dark ? 0.07 : 0.35;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, f.r, f.r * 0.45, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * A koi pond painted onto the top of the page. Fish swim and feed, water ripples
 * under clicks and wakes, and the season decides what floats on top.
 */
export default function KoiPond({ children }: { children?: React.ReactNode }) {
  const { season, actual, cycle } = useSeason();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const sim = useRef({
    width: 0,
    height: 0,
    koi: [] as Koi[],
    food: [] as Food[],
    ripples: [] as Ripple[],
    floaters: [] as Floater[],
    sparkles: [] as Sparkle[],
    water: null as Water | null,
    pointer: { x: 0, y: 0, speed: 0, down: false, dragged: false, startX: 0, startY: 0 },
    nextSurface: 0,
    now: 0,
    dragonDone: false,
    /** Set when frames run slow: the pond switches to a lighter mode. */
    lowPower: false,
    /** The visitor asked for less motion: the pond stays still. */
    reduced: false,
    season: null as Season | null,
    draw: null as null | (() => void),
  });

  // Reseed what floats on the water whenever the season changes.
  useEffect(() => {
    const s = sim.current;
    s.season = season;
    if (season && s.width) {
      s.floaters = seedFloaters(season, s.width, s.height);
      s.draw?.();
    }
  }, [season]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!container || !canvas || !ctx) return;
    const s = sim.current;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const water = new Water(5);
    // A still pond takes no disturbances, so clicks can't leave frozen dents.
    s.water = s.reduced ? null : water;
    let dpr = 1;
    let waterClock = 0;

    const burst = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const a = rand(0, TAU);
        const v = rand(0.3, 1.4);
        s.sparkles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
      }
    };

    // A resize keeps the pond's state: fish keep their meals, the dragon stays.
    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      const first = !s.width || !s.koi.length;
      const changed = first || Math.abs(width - s.width) > 1 || Math.abs(height - s.height) > 1;
      const sx = first ? 1 : width / s.width;
      const sy = first ? 1 : height / s.height;
      dpr = s.lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      s.width = width;
      s.height = height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      // This effect's water is new each time it runs, so size it on first use too.
      if (changed || !water.sized) water.resize(width, height);
      if (!changed) return;

      const count = width < 480 ? 3 : 4;
      if (first || count !== s.koi.length || Math.abs(sx - 1) > 0.25) {
        // A big change needs freshly sized fish. Carry their progress over.
        const old = [...s.koi].sort((a, b) => Number(b.dragon) - Number(a.dragon) || b.eaten - a.eaten);
        s.koi = Array.from({ length: count }, (_, i) => makeKoi(width, height, i));
        old.slice(0, count).forEach((prev, i) => {
          s.koi[i].eaten = prev.eaten;
          if (prev.dragon) applyDragon(s.koi[i]);
        });
      } else {
        // A small one just moves each fish, without bending its spine.
        for (const koi of s.koi) {
          const dx = koi.spine[0].x * (sx - 1);
          const dy = koi.spine[0].y * (sy - 1);
          for (const p of koi.spine) {
            p.x += dx;
            p.y += dy;
          }
        }
      }

      if (first) {
        if (s.season) s.floaters = seedFloaters(s.season, width, height);
        return;
      }
      for (const item of [...s.food, ...s.floaters]) {
        item.x *= sx;
        item.y *= sy;
      }
      for (const f of s.floaters) {
        if (!f.anchor) continue;
        f.anchor.x *= sx;
        f.anchor.y *= sy;
      }
    };

    const dragonize = (koi: Koi) => {
      s.dragonDone = true;
      applyDragon(koi);
      koi.spook = 1;
      burst(koi.spine[0].x, koi.spine[0].y, 26);
      water.disturb(koi.spine[0].x, koi.spine[0].y, 22, 9);
      sound.sparkle();
    };

    const eat = (koi: Koi, pellet: Food) => {
      const index = s.food.indexOf(pellet);
      if (index < 0) return; // another fish got it first this frame
      s.food.splice(index, 1);
      s.ripples.push({ x: pellet.x, y: pellet.y, r: 2, max: 12, life: 0.9 });
      water.disturb(pellet.x, pellet.y, 6, 2.2);
      sound.gulp();
      koi.eaten++;
      if (koi.eaten >= DRAGON_MEALS && !s.dragonDone) dragonize(koi);
    };

    const update = (dt: number, now: number) => {
      s.now = now;
      const { width: W, height: H, pointer } = s;
      const winter = s.season === "winter";

      // Step the water at 60Hz, so it moves at the same speed on 120Hz screens.
      waterClock += dt;
      while (waterClock >= 0.5) {
        water.step();
        waterClock -= 1;
      }
      // The odd drop keeps the surface faintly alive.
      if (Math.random() < (winter ? 0.02 : 0.05) * dt) water.disturb(rand(0, W), rand(0, H), 4, rand(-0.6, 0.6));

      for (const koi of s.koi) {
        const head = koi.spine[0];
        koi.turnTimer -= dt;
        if (koi.turnTimer <= 0) {
          koi.turn = rand(-0.022, 0.022);
          koi.turnTimer = rand(50, 160);
        }
        let steer = koi.turn;
        let seeking = false;

        // Keep to the pond.
        const mx = 30;
        const my = Math.min(26, H * 0.18);
        if (head.x < mx || head.x > W - mx || head.y < my || head.y > H - my) {
          steer += angleDiff(Math.atan2(H / 2 - head.y, W / 2 - head.x), koi.angle) * 0.07;
        }

        // Give each other room (and grumble on a bump).
        for (const other of s.koi) {
          if (other === koi) continue;
          const dx = head.x - other.spine[0].x;
          const dy = head.y - other.spine[0].y;
          const d = Math.hypot(dx, dy);
          if (d < koi.len * 0.7 && d > 0) steer += angleDiff(Math.atan2(dy, dx), koi.angle) * 0.02;
        }

        // Race to the nearest food.
        let nearest: Food | null = null;
        let nearestD = Infinity;
        for (const f of s.food) {
          const d = Math.hypot(f.x - head.x, f.y - head.y);
          if (d < nearestD) {
            nearest = f;
            nearestD = d;
          }
        }
        if (nearest && nearestD < 320) {
          seeking = true;
          steer += angleDiff(Math.atan2(nearest.y - head.y, nearest.x - head.x), koi.angle) * 0.09;
          if (nearestD < koi.len * 0.16 + 4) eat(koi, nearest);
        }

        // Hovering leaves them in peace; dragging a finger or the mouse
        // through the water sweeps them out of the way.
        if (pointer.down && pointer.speed > 1.5) {
          const d = Math.hypot(head.x - pointer.x, head.y - pointer.y);
          if (d < 90) {
            steer += angleDiff(Math.atan2(head.y - pointer.y, head.x - pointer.x), koi.angle) * 0.18;
            koi.spook = 1;
          }
        }

        // Koi swim in bursts: a few strong tail beats, then a long glide.
        koi.glideTimer -= dt;
        if (koi.glideTimer <= 0) {
          koi.bursting = !koi.bursting;
          koi.glideTimer = koi.bursting ? rand(35, 80) : rand(60, 170);
        }
        const urgent = seeking || koi.spook > 0.3;
        const thrustTarget = urgent ? 1 : koi.bursting ? 0.85 : 0.2;
        koi.thrust += (thrustTarget - koi.thrust) * 0.05 * dt;

        steer = Math.max(-0.09, Math.min(0.09, steer));
        koi.angle += steer * dt;
        koi.spook *= Math.pow(0.97, dt);
        const target = koi.base * (0.55 + 0.6 * koi.thrust) * (winter ? 0.55 : 1) * (1 + koi.spook * 2.2 + (seeking ? 0.8 : 0));
        koi.speed += (target - koi.speed) * 0.05 * dt;
        koi.beat += (0.07 + koi.speed * 0.17) * (0.35 + 0.65 * koi.thrust) * dt;

        // The head goes where the fish is heading; the body trails behind.
        head.x += Math.cos(koi.angle) * koi.speed * dt;
        head.y += Math.sin(koi.angle) * koi.speed * dt;
        const seg = koi.len / (SEGMENTS - 1);
        for (let i = 1; i < koi.spine.length; i++) {
          const a = koi.spine[i - 1];
          const b = koi.spine[i];
          const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          b.x = a.x + ((b.x - a.x) / d) * seg;
          b.y = a.y + ((b.y - a.y) / d) * seg;
        }

        // Wake: the nose pushes water ahead and the tail sheds alternating
        // swirls. A fast fish churns the surface much harder.
        const tail = koi.spine[koi.spine.length - 1];
        const fast = koi.speed > 1.1;
        water.disturb(
          head.x + Math.cos(koi.angle) * koi.len * 0.1,
          head.y + Math.sin(koi.angle) * koi.len * 0.1,
          koi.len * 0.1,
          0.12 * koi.speed * koi.speed * dt,
        );
        water.disturb(tail.x, tail.y, koi.len * 0.12, Math.sin(koi.beat) * 0.3 * koi.speed * (0.3 + koi.thrust) * dt);

        // Passing fish shove the leaves and petals floating above them.
        for (const f of s.floaters) {
          if (f.kind === "ice") continue;
          const d = Math.hypot(f.x - head.x, f.y - head.y);
          const reach = f.r + (fast ? 16 : 8);
          if (d < reach && d > 0) {
            const push = (f.anchor ? 0.015 : 0.04) * (fast ? 2.5 : 1);
            f.vx += ((f.x - head.x) / d) * push;
            f.vy += ((f.y - head.y) / d) * push;
          }
        }

        if (koi.dragon && Math.random() < 0.25 * dt) {
          const p = koi.spine[Math.floor(rand(0, koi.spine.length))];
          s.sparkles.push({ x: p.x + rand(-4, 4), y: p.y + rand(-4, 4), vx: rand(-0.2, 0.2), vy: rand(-0.4, -0.1), life: 1 });
        }
      }

      // Now and then a fish kisses the surface.
      if (now > s.nextSurface && s.koi.length) {
        const koi = pick(s.koi);
        s.ripples.push({ x: koi.spine[0].x, y: koi.spine[0].y, r: 2, max: rand(14, 22), life: 1 });
        water.disturb(koi.spine[0].x, koi.spine[0].y, 5, 2);
        s.nextSurface = now + rand(3500, 7000);
      }

      // Food floats, drifting with the waves.
      const drift = (v: number) => Math.max(-0.25, Math.min(0.25, v * 0.06));
      for (const f of s.food) {
        f.age += dt;
        const slope = water.slope(f.x, f.y);
        f.x -= drift(slope.x) * dt;
        f.y -= drift(slope.y) * dt;
      }
      s.food = s.food.filter((f) => f.age < FOOD_LIFE);

      for (const r of s.ripples) {
        r.r += (r.max - r.r) * 0.045 * dt + 0.08 * dt;
        r.life -= 0.016 * dt;
      }
      s.ripples = s.ripples.filter((r) => r.life > 0);

      for (const f of s.floaters) {
        if (f.land < 1) {
          f.land = Math.min(1, f.land + 0.045 * dt);
          if (f.land === 1) {
            const snow = f.kind === "snow";
            s.ripples.push({ x: f.x, y: f.y, r: 2, max: snow ? 7 : 16, life: snow ? 0.5 : 0.9 });
            water.disturb(f.x, f.y, snow ? 3 : 5, snow ? 0.8 : 2);
          }
        }
        if (f.ttl !== undefined && f.land === 1) {
          f.ttl -= dt;
          if (f.ttl <= 0) f.life -= 0.006 * dt;
        }
        if (f.kind !== "ice") {
          // Waves push floating things downhill.
          const slope = water.slope(f.x, f.y);
          const k = f.anchor ? 0.004 : 0.012;
          const cap = (v: number) => Math.max(-0.04, Math.min(0.04, v * k));
          f.vx -= cap(slope.x) * dt;
          f.vy -= cap(slope.y) * dt;
        }
        if (f.anchor) {
          // Lily pads are rooted: they rock, then settle back.
          f.vx += (f.anchor.x - f.x) * 0.002 * dt;
          f.vy += (f.anchor.y - f.y) * 0.002 * dt;
          f.vx *= Math.pow(0.95, dt);
          f.vy *= Math.pow(0.95, dt);
        } else {
          f.vx *= Math.pow(0.99, dt);
          f.vy *= Math.pow(0.99, dt);
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += (f.vr + f.vx * 0.01) * dt;
        if (f.x < -20) f.x = W + 20;
        if (f.x > W + 20) f.x = -20;
        if (f.y < -20) f.y = H + 20;
        if (f.y > H + 20) f.y = -20;
      }
      s.floaters = s.floaters.filter((f) => f.life > 0);

      for (const p of s.sparkles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.96, dt);
        p.vy *= Math.pow(0.96, dt);
        p.life -= 0.018 * dt;
      }
      s.sparkles = s.sparkles.filter((p) => p.life > 0);

      pointer.speed *= Math.pow(0.85, dt);
    };

    const draw = () => {
      const dark = !document.documentElement.classList.contains("light");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, s.width, s.height);

      for (const koi of s.koi) drawKoi(ctx, koi, dpr, dark, s.now, s.lowPower);

      // The water's surface over the fish: light and shade from the waves.
      water.render(ctx, dark);

      for (const r of s.ripples) {
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = dark ? `rgba(0, 0, 0, ${0.25 * r.life})` : `rgba(40, 72, 62, ${0.2 * r.life})`;
        ctx.beginPath();
        ctx.arc(r.x + 0.8, r.y + 0.8, r.r, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(dark ? 0.35 : 0.8) * r.life})`;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r * 0.55, 0, TAU);
        ctx.stroke();
      }

      ctx.fillStyle = "#B98A4E";
      for (const f of s.food) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (FOOD_LIFE - f.age) / 120));
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.9, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const f of s.floaters) drawFloater(ctx, f, dark, s.season, s.lowPower);

      // Sparkles: little four-point stars.
      ctx.strokeStyle = "#F7D46A";
      ctx.lineWidth = 1;
      for (const p of s.sparkles) {
        const r = 2.4 * p.life;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.moveTo(p.x - r, p.y);
        ctx.lineTo(p.x + r, p.y);
        ctx.moveTo(p.x, p.y - r);
        ctx.lineTo(p.x, p.y + r);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    s.draw = draw;

    resize();
    s.now = performance.now();
    draw();

    const observer = new ResizeObserver(() => {
      resize();
      draw();
    });
    observer.observe(container);

    // Repaint on a theme switch, even while the pond is still or off screen.
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    if (s.reduced) {
      return () => {
        observer.disconnect();
        theme.disconnect();
        s.draw = null;
      };
    }

    // Whatever settles out of the air (see season-particles) floats here.
    const onLand = (event: Event) => {
      const { detail } = event as CustomEvent<Landing>;
      // When the water is crowded, the oldest arrival starts to fade.
      const fallen = s.floaters.filter((f) => f.ttl !== undefined && f.ttl > 0);
      if (fallen.length >= MAX_FALLEN) fallen[0].ttl = 0;
      s.floaters.push({
        ...detail,
        vy: 0,
        vr: rand(-0.004, 0.004),
        land: 0.3, // already nearly down, so it settles without a jump
        life: 1,
        ttl: detail.kind === "snow" ? 0 : rand(900, 1800),
      });
    };
    window.addEventListener("koi:land", onLand);

    // Only animate while the pond is on screen.
    let frame = 0;
    let running = false;
    let last = performance.now();
    let failed = false;
    // How long a frame takes here (smoothed), and whether we've dropped to the
    // lighter mode for slower devices: every other frame, at 1x resolution.
    let cost = 0;
    let frames = 0;
    let skip = false;
    const loop = (now: number) => {
      // Book the next frame first, so one bad frame can't stop the pond for good.
      frame = requestAnimationFrame(loop);
      if (s.lowPower && (skip = !skip)) return;
      // A frame's timestamp can predate `last` (set from performance.now() when the
      // pond scrolls back into view), and a negative step shrinks ripples below zero.
      const dt = Math.max(0, Math.min(3, (now - last) / 16.67));
      last = Math.max(last, now);
      try {
        const started = performance.now();
        update(dt, Math.max(now, s.now));
        draw();
        cost = cost * 0.9 + (performance.now() - started) * 0.1;
        if (!s.lowPower && ++frames > 40 && cost > 6) {
          s.lowPower = true;
          resize();
          draw(); // resizing clears the canvas
        }
      } catch (error) {
        if (!failed) console.error(error);
        failed = true;
      }
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !running) {
        running = true;
        last = performance.now();
        frame = requestAnimationFrame(loop);
      } else if (!entry.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(frame);
      }
    });
    // Start swimming once the page has loaded and settled (the first frame is already drawn).
    const cancelStart = afterLoadIdle(() => visibility.observe(container));

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      theme.disconnect();
      cancelStart();
      visibility.disconnect();
      window.removeEventListener("koi:land", onLand);
      s.draw = null;
    };
  }, []);

  // In a still pond, pellets show briefly and then vanish.
  const stillTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(stillTimer.current), []);

  const toLocal = (clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handleDown = (event: React.PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || isControl(event.target)) return;
    const { x, y } = toLocal(event.clientX, event.clientY);
    Object.assign(sim.current.pointer, { x, y, speed: 0, down: true, dragged: false, startX: x, startY: y });
  };

  const handleMove = (event: React.PointerEvent) => {
    const p = sim.current.pointer;
    if (!p.down || !event.isPrimary) return;
    const { x, y } = toLocal(event.clientX, event.clientY);
    const step = Math.hypot(x - p.x, y - p.y);
    p.speed = Math.max(p.speed, step);
    p.x = x;
    p.y = y;
    if (Math.hypot(x - p.startX, y - p.startY) > 6) p.dragged = true;
    // The drag stirs the water behind it too.
    if (step > 1.5) sim.current.water?.disturb(x, y, 8, Math.min(3, step * 0.25));
  };

  const handleUp = (event: React.PointerEvent) => {
    if (event.isPrimary) sim.current.pointer.down = false;
  };

  /** Scatter a few pellets at a point on the water. */
  const feedAt = useCallback((x: number, y: number) => {
    const s = sim.current;
    for (let i = 0; i < 3; i++) {
      s.food.push({ x: x + rand(-8, 8), y: y + rand(-6, 6), age: 0 });
    }
    s.food = s.food.slice(-12);
    sound.plop();
    if (s.reduced) {
      s.draw?.();
      window.clearTimeout(stillTimer.current);
      stillTimer.current = window.setTimeout(() => {
        s.food = [];
        s.draw?.();
      }, 1500);
      return;
    }
    s.ripples.push({ x, y, r: 2, max: 24, life: 1 });
    s.water?.disturb(x, y, 10, 6);
  }, []);

  // A click on a fish boops it; a click on the water drops food. The end of a
  // drag is not a click, and neither is a click on a link or button.
  const handleClick = (event: React.MouseEvent) => {
    if (isControl(event.target)) return;
    const { x, y } = toLocal(event.clientX, event.clientY);
    const s = sim.current;
    s.pointer.speed = 0;
    if (s.pointer.dragged) {
      s.pointer.dragged = false;
      return;
    }

    const booped = s.koi.find((k) =>
      k.spine.slice(0, Math.round(k.spine.length * 0.8)).some((p) => Math.hypot(p.x - x, p.y - y) < k.len * 0.13 + 6),
    );
    if (booped) {
      sound.boop();
      if (s.reduced) return;
      booped.spook = 0.6;
      s.ripples.push({ x, y, r: 2, max: 10, life: 0.7 });
      s.water?.disturb(x, y, 5, 2);
      return;
    }

    feedAt(x, y);
  };

  // The "F" keyboard shortcut drops food somewhere in open water.
  useEffect(() => {
    const onFeed = () => {
      const s = sim.current;
      if (!s.width) return;
      feedAt(rand(s.width * 0.2, s.width * 0.8), rand(s.height * 0.3, s.height * 0.75));
    };
    window.addEventListener("koi:feed", onFeed);
    return () => window.removeEventListener("koi:feed", onFeed);
  }, [feedAt]);

  const meta = season ? SEASON_META[season] : null;

  return (
    <div
      ref={containerRef}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onPointerLeave={handleUp}
      onClick={handleClick}
      className={POND_CLASS}
      style={POND_STYLE}
    >
      <p className="sr-only">
        A koi pond in {meta?.label.toLowerCase() ?? "season"}. Click or tap the water to feed the koi, or drag through it to move the water.
      </p>
      <PondWaves />
      <canvas ref={canvasRef} className="pond-fade absolute inset-0 h-full w-full" aria-hidden="true" />
      <Branch season={season} />
      <SeasonParticles />

      {meta && (
        <button
          type="button"
          onClick={cycle}
          className="group/season absolute bottom-2 right-3 z-20 flex items-center gap-1.5 rounded-full border border-white/30 bg-black/75 py-1 pl-2 pr-2.5 text-[0.7rem] font-medium text-white backdrop-blur-sm transition-colors hover:bg-black/90 sm:right-4"
          title="The pond follows today's season. Click (or press S) to preview the others."
          aria-keyshortcuts="s"
          aria-label={`Season: ${meta.label}. Click to preview the next season.`}
        >
          {meta.label}
          {season === actual && <span className="h-1 w-1 rounded-full bg-emerald-400" title="Today's season" />}
          <FiRefreshCw className="text-[0.6rem] opacity-50 transition-transform duration-500 group-hover/season:rotate-180" />
        </button>
      )}

      {children}
    </div>
  );
}
