"use client";

import { useEffect, useRef } from "react";
import { useSeason } from "../providers/SeasonProvider";
import { MOMIJI, SAKURA, maplePath, petalPath } from "../../lib/shapes";
import type { Season } from "../../lib/season";
import { afterLoadIdle } from "../../lib/idle";

/** Sent as a "koi:land" window event when something in the air touches the water. */
export interface Landing {
  kind: "petal" | "leaf" | "snow";
  x: number;
  y: number;
  r: number;
  rot: number;
  vx: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  push: number;
  rot: number;
  vr: number;
  size: number;
  phase: number;
  color: string;
  /** Height at which it meets the water. Beyond the pond means it drifts past. */
  landAt: number;
}

const COUNT: Record<Season, number> = { spring: 7, summer: 6, autumn: 6, winter: 16 };
const SIZE: Record<Season, [number, number]> = { spring: [4, 7], summer: [1.6, 2.6], autumn: [4, 7], winter: [1, 2.6] };
const SPRITE = 64;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** The firefly glow, painted once and then stamped, instead of a new gradient every frame. */
function glowSprite() {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE;
  const g = sprite.getContext("2d")!;
  const half = SPRITE / 2;
  const gradient = g.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, "rgba(255, 214, 120, 0.95)");
  gradient.addColorStop(0.35, "rgba(255, 170, 70, 0.35)");
  gradient.addColorStop(1, "rgba(255, 170, 70, 0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, SPRITE, SPRITE);
  return sprite;
}

/**
 * Seasonal weather over the koi pond: sakura petals, summer sun glints (or
 * fireflies at night), maple leaves or snow, kept inside the pond it sits in.
 * Some of what falls settles on the water. A quick flick of the cursor across
 * the pond stirs the air.
 */
export default function SeasonParticles() {
  const { season } = useSeason();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!season || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const falling = season !== "summer";
    const glow = season === "summer" ? glowSprite() : null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const particles: Particle[] = [];

    const spawn = (anywhere: boolean): Particle => {
      const [min, max] = SIZE[season];
      const size = rand(min, max);
      // Bigger reads as nearer, so it falls a little faster.
      const depth = 0.8 + (0.4 * (size - min)) / (max - min);
      const y = anywhere ? rand(0, height) : rand(-40, -10);
      return {
        x: rand(0, width),
        y,
        vx: season === "summer" ? rand(-0.3, 0.3) : rand(-0.25, 0.35),
        vy: season === "summer" ? rand(-0.3, 0.3) : (season === "winter" ? rand(0.2, 0.45) : rand(0.25, 0.5)) * depth,
        push: 0,
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.02, 0.02),
        size,
        phase: rand(0, Math.PI * 2),
        color: season === "spring" ? pick(SAKURA) : season === "autumn" ? pick(MOMIJI) : "",
        // Always below where it starts, so nothing lands the moment it appears.
        landAt: Math.max(y + 30, rand(height * 0.2, height * 2)),
      };
    };

    const resize = () => {
      const rect = (canvas.parentElement ?? canvas).getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const sx = width ? rect.width / width : 1;
      const sy = height ? rect.height / height : 1;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const p of particles) {
        p.x *= sx;
        p.y *= sy;
        p.landAt *= sy;
      }
      // Fewer on narrow screens.
      const count = Math.round(COUNT[season] * (width < 480 ? 0.6 : 1));
      particles.length = Math.min(particles.length, count);
      while (particles.length < count) particles.push(spawn(true));
    };
    resize();

    // Cursor "wind": remember where the pointer is and how fast it moves.
    const wind = { x: -999, y: -999, vx: 0, vy: 0, at: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      // After a pause (or a new tap) the jump in position is not a gust.
      const fresh = e.timeStamp - wind.at > 100;
      wind.vx = fresh ? 0 : Math.max(-40, Math.min(40, x - wind.x));
      wind.vy = fresh ? 0 : Math.max(-40, Math.min(40, y - wind.y));
      wind.x = x;
      wind.y = y;
      wind.at = e.timeStamp;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    const sizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) sizeObserver.observe(canvas.parentElement);

    const land = (p: Particle) => {
      if (season === "summer") return;
      const snow = season === "winter";
      const detail: Landing = {
        kind: snow ? "snow" : season === "spring" ? "petal" : "leaf",
        x: p.x,
        y: p.y,
        // Things look a touch smaller down on the water than up in the air.
        r: p.size * (snow ? 0.85 : 0.75),
        rot: p.rot,
        vx: (p.vx + p.push) * 0.15,
        color: snow ? "#FBFCFE" : p.color,
      };
      window.dispatchEvent(new CustomEvent<Landing>("koi:land", { detail }));
    };

    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // A frame's timestamp can predate `last`, so never step backwards.
      const dt = Math.max(0, Math.min(3, (now - last) / 16.67));
      last = Math.max(last, now);
      const dark = !document.documentElement.classList.contains("light");
      // A slow breeze that rises and falls, shared by everything in the air.
      const breeze = Math.sin(now * 0.00021) * Math.sin(now * 0.00057) * 0.35;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.phase += 0.02 * dt;

        const dx = p.x - wind.x;
        const dy = p.y - wind.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 110) {
          const force = (1 - dist / 110) * 0.05 * dt;
          p.push += wind.vx * force;
          p.vy += wind.vy * force * 0.3;
        }
        p.push *= Math.pow(0.95, dt);

        if (falling) {
          p.x += (p.vx + Math.sin(p.phase) * 0.3 + p.push + breeze) * dt;
          p.y += p.vy * dt;
          p.vy += ((season === "winter" ? 0.32 : 0.38) - p.vy) * 0.02 * dt;
          p.rot += p.vr * dt;
          if (p.y >= p.landAt && p.y < height && p.x > 0 && p.x < width) {
            land(p);
            Object.assign(p, spawn(false));
          } else if (p.y > height + 30 || p.x < -40 || p.x > width + 40) {
            Object.assign(p, spawn(false));
          }
        } else if (dark) {
          p.vx += rand(-0.03, 0.03) * dt;
          p.vy += rand(-0.03, 0.03) * dt;
          const speed = Math.hypot(p.vx, p.vy);
          if (speed > 0.45) {
            p.vx *= 0.45 / speed;
            p.vy *= 0.45 / speed;
          }
          p.x = (p.x + (p.vx + p.push) * dt + width) % width;
          p.y = (p.y + p.vy * dt + height) % height;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        if (season === "spring") {
          ctx.rotate(p.rot);
          ctx.scale(p.size, p.size * (0.35 + Math.abs(Math.cos(p.phase * 1.4)) * 0.65));
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = p.color;
          ctx.fill(petalPath());
        } else if (season === "autumn") {
          ctx.rotate(p.rot);
          ctx.scale(p.size * (0.4 + Math.abs(Math.cos(p.phase)) * 0.6), p.size);
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = p.color;
          ctx.fill(maplePath());
        } else if (season === "winter") {
          ctx.globalAlpha = dark ? 0.8 : 0.6;
          ctx.fillStyle = dark ? "#F2F5FA" : "#8C9BB0";
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (dark && glow) {
          // Summer nights: fireflies (hotaru) blink slowly, out of phase, in warm amber.
          const r = p.size * 5;
          ctx.globalAlpha = Math.pow((Math.sin(now * 0.0016 + p.phase * 3) + 1) / 2, 2.5);
          ctx.drawImage(glow, -r, -r, r * 2, r * 2);
        } else {
          // Summer days: sunlight glinting off the ripples, twinkling in place.
          const glint = Math.pow(Math.max(0, Math.sin(now * 0.0022 + p.phase * 3)), 6);
          const r = p.size * (1.4 + glint * 2.2);
          ctx.globalAlpha = glint;
          ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 0.9;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-r * 1.6, 0);
          ctx.lineTo(r * 1.6, 0);
          ctx.moveTo(0, -r);
          ctx.lineTo(0, r);
          ctx.stroke();
          // Once a glint fades out, it reappears somewhere else.
          if (glint < 0.001 && Math.random() < 0.02 * dt) {
            p.x = rand(0, width);
            p.y = rand(0, height);
          }
        }
        ctx.restore();
      }

      const calm = Math.pow(0.8, dt);
      wind.vx *= calm;
      wind.vy *= calm;
    };

    // Only animate while the pond is on screen.
    let running = false;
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
    const cancelStart = afterLoadIdle(() => visibility.observe(canvas));

    return () => {
      cancelAnimationFrame(frame);
      cancelStart();
      visibility.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener("pointermove", onMove);
      ctx.clearRect(0, 0, width, height);
    };
  }, [season]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}