'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Fish = {
  x: number;
  y: number;
  angle: number;
  speed: number;
  phase: number;
  drift: number;
  size: number;
  pattern: number;
  snack: { x: number; y: number } | null;
};

type Ripple = { x: number; y: number; radius: number; life: number; strength: number };
type Snack = { x: number; y: number; life: number };

const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const random = (min: number, max: number) => min + Math.random() * (max - min);

function makeFish(width: number, height: number, index: number): Fish {
  return {
    x: width * (0.18 + index * 0.23),
    y: height * (0.32 + (index % 2) * 0.34),
    angle: index % 2 ? Math.PI : 0,
    speed: random(0.42, 0.75),
    phase: random(0, TAU),
    drift: random(-0.45, 0.45),
    size: random(0.76, 1.08),
    pattern: index % 3,
    snack: null,
  };
}

function bodyPath(ctx: CanvasRenderingContext2D, length: number) {
  ctx.beginPath();
  ctx.moveTo(length * 0.49, 0);
  ctx.bezierCurveTo(length * 0.46, length * 0.14, length * 0.31, length * 0.205, length * 0.08, length * 0.2);
  ctx.bezierCurveTo(-length * 0.13, length * 0.19, -length * 0.33, length * 0.12, -length * 0.43, length * 0.065);
  ctx.quadraticCurveTo(-length * 0.49, 0, -length * 0.43, -length * 0.065);
  ctx.bezierCurveTo(-length * 0.33, -length * 0.12, -length * 0.13, -length * 0.19, length * 0.08, -length * 0.2);
  ctx.bezierCurveTo(length * 0.31, -length * 0.205, length * 0.46, -length * 0.14, length * 0.49, 0);
  ctx.closePath();
}

function drawFish(ctx: CanvasRenderingContext2D, fish: Fish, time: number, unit: number) {
  const length = unit * fish.size;
  const tailBeat = Math.sin(time * 0.008 + fish.phase) * length * 0.075;
  const finBeat = Math.sin(time * 0.005 + fish.phase) * 0.04;
  const patterns = [
    { marks: ['#d94c36', '#292528'], fin: '#fff2d9' },
    { marks: ['#e5aa43', '#b55231'], fin: '#fff0c8' },
    { marks: ['#292528', '#d44937'], fin: '#f5eee1' },
  ];
  const colors = patterns[fish.pattern];

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.angle);
  ctx.scale(1, 0.84 + Math.sin(fish.phase + time * 0.002) * 0.035);

  // Flowing forked tail, bending with each stroke.
  ctx.save();
  ctx.translate(-length * 0.39, 0);
  ctx.rotate(Math.sin(time * 0.009 + fish.phase) * 0.24);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-length * 0.1, -length * 0.025, -length * 0.2, -length * 0.19 - tailBeat, -length * 0.34, -length * 0.2 - tailBeat);
  ctx.quadraticCurveTo(-length * 0.3, -length * 0.035, -length * 0.39, 0);
  ctx.quadraticCurveTo(-length * 0.3, length * 0.035, -length * 0.34, length * 0.2 + tailBeat);
  ctx.bezierCurveTo(-length * 0.2, length * 0.19 + tailBeat, -length * 0.1, length * 0.025, 0, 0);
  ctx.closePath();
  ctx.fillStyle = colors.fin;
  ctx.fill();
  ctx.strokeStyle = 'rgba(33, 32, 30, .22)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-length * 0.03, 0);
  ctx.quadraticCurveTo(-length * 0.19, -length * 0.08 - tailBeat * 0.4, -length * 0.34, -length * 0.2 - tailBeat);
  ctx.moveTo(-length * 0.03, 0);
  ctx.quadraticCurveTo(-length * 0.19, length * 0.08 + tailBeat * 0.4, -length * 0.34, length * 0.2 + tailBeat);
  ctx.stroke();
  ctx.restore();

  // Pectoral fins and dorsal fin.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(length * 0.02, side * length * 0.125);
    ctx.rotate(side * (0.48 + finBeat));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-length * 0.02, side * length * 0.02, -length * 0.22, side * length * 0.16, -length * 0.3, side * length * 0.13);
    ctx.quadraticCurveTo(-length * 0.22, -side * length * 0.015, -length * 0.07, -side * length * 0.02);
    ctx.closePath();
    ctx.fillStyle = colors.fin;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.strokeStyle = 'rgba(33, 32, 30, .18)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-length * 0.12, -length * 0.16);
  ctx.quadraticCurveTo(-length * 0.02, -length * 0.26, length * 0.14, -length * 0.185);
  ctx.quadraticCurveTo(length * 0.01, -length * 0.18, -length * 0.12, -length * 0.16);
  ctx.fillStyle = colors.fin;
  ctx.globalAlpha = 0.78;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Soft shadow and porcelain body.
  ctx.save();
  ctx.translate(0, 2);
  bodyPath(ctx, length);
  ctx.fillStyle = 'rgba(0, 0, 0, .24)';
  ctx.fill();
  ctx.restore();
  bodyPath(ctx, length);
  const body = ctx.createLinearGradient(0, -length * 0.2, 0, length * 0.2);
  body.addColorStop(0, '#fffdf7');
  body.addColorStop(0.52, '#f4ead9');
  body.addColorStop(1, '#d2c2aa');
  ctx.fillStyle = body;
  ctx.fill();

  // Irregular sumi and beni patches, clipped to the fish's body.
  ctx.save();
  bodyPath(ctx, length);
  ctx.clip();
  const spots = fish.pattern === 2
    ? [[0.27, -0.055, 0.105, 0.12, 1], [0.02, 0.07, 0.11, 0.105, 0], [-0.22, -0.015, 0.13, 0.13, 1], [-0.35, 0.03, 0.075, 0.085, 0]]
    : [[0.3, 0.055, 0.11, 0.12, 0], [0.06, -0.04, 0.14, 0.14, 0], [-0.2, 0.035, 0.135, 0.14, 1], [-0.35, -0.025, 0.075, 0.09, 0]];
  for (const [x, y, rx, ry, color] of spots) {
    ctx.beginPath();
    ctx.ellipse(length * x, length * y, length * rx, length * ry, x * 0.8, 0, TAU);
    ctx.fillStyle = colors.marks[color];
    ctx.fill();
  }
  ctx.restore();

  // Scales, gills and eyes give the silhouette a little definition at banner size.
  ctx.strokeStyle = 'rgba(87, 73, 58, .18)';
  ctx.lineWidth = 0.65;
  for (let i = -1; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(length * (0.03 - i * 0.075), 0, length * 0.085, -1.05, 1.05);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(length * 0.25, 0, length * 0.095, -1.1, 1.1);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(length * 0.405, side * length * 0.075, length * 0.018, 0, TAU);
    ctx.fillStyle = '#171718';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(length * 0.41, side * length * 0.079, length * 0.005, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.restore();
}

export default function InteractiveKoiBanner() {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderOnce = useRef<((now: number) => void) | null>(null);
  const scene = useRef({ width: 0, height: 0, fish: [] as Fish[], ripples: [] as Ripple[], snacks: [] as Snack[] });
  const pointer = useRef({ x: -1000, y: -1000, activeUntil: 0 });
  const [fed, setFed] = useState(false);

  const feed = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = frameRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const pond = scene.current;
    pond.ripples.push({ x, y, radius: 2, life: 1, strength: 1 });
    pond.snacks.push({ x: x + random(-6, 6), y: y + random(-5, 5), life: 1 });
    pond.snacks = pond.snacks.slice(-8);
    pond.fish.forEach((fish) => {
      if (!fish.snack || Math.hypot(fish.x - x, fish.y - y) < Math.hypot(fish.x - fish.snack.x, fish.y - fish.snack.y)) {
        fish.snack = { x, y };
      }
    });
    pointer.current = { x, y, activeUntil: performance.now() + 1100 };
    renderOnce.current?.(performance.now());
    setFed(true);
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!frame || !canvas || !ctx) return;

    const pond = scene.current;
    let dpr = 1;
    let animation = 0;
    let visible = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const bounds = frame.getBoundingClientRect();
      const width = bounds.width;
      const height = bounds.height;
      if (Math.abs(width - pond.width) < 1 && Math.abs(height - pond.height) < 1) return;
      pond.width = width;
      pond.height = height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      pond.fish = Array.from({ length: width < 500 ? 3 : 4 }, (_, i) => makeFish(width, height, i));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const render = (now: number, dt: number) => {
      const width = pond.width;
      const height = pond.height;
      if (!width || !height) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (const fish of pond.fish) {
        const headMargin = fish.size * 58;
        let targetAngle = fish.angle + Math.sin(now * 0.00035 + fish.phase) * 0.018 + fish.drift * 0.002;

        if (fish.snack) {
          const dx = fish.snack.x - fish.x;
          const dy = fish.snack.y - fish.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 150) targetAngle = Math.atan2(dy, dx);
          if (distance < 14) {
            fish.snack = null;
            pond.ripples.push({ x: fish.x, y: fish.y, radius: 2, life: 0.85, strength: 0.65 });
          }
        }

        const cursor = pointer.current;
        const pointerDistance = Math.hypot(fish.x - cursor.x, fish.y - cursor.y);
        if (now < cursor.activeUntil && pointerDistance < 105) {
          targetAngle = Math.atan2(fish.y - cursor.y, fish.x - cursor.x);
        }

        if (fish.x < headMargin) targetAngle = Math.atan2(height * 0.5 - fish.y, width * 0.55 - fish.x);
        else if (fish.x > width - headMargin) targetAngle = Math.atan2(height * 0.5 - fish.y, width * 0.45 - fish.x);
        if (fish.y < 22) targetAngle = Math.atan2(height * 0.54 - fish.y, width * 0.5 - fish.x);
        else if (fish.y > height - 22) targetAngle = Math.atan2(height * 0.46 - fish.y, width * 0.5 - fish.x);

        fish.angle += clamp(angleDiff(targetAngle, fish.angle), -0.018 * dt, 0.018 * dt);
        const urgency = fish.snack ? 1.25 : 1;
        const speed = fish.speed * urgency;
        fish.x += Math.cos(fish.angle) * speed * dt;
        fish.y += Math.sin(fish.angle) * speed * dt;
        drawFish(ctx, fish, now, clamp(width * 0.17, 67, 106));
      }

      pond.snacks = pond.snacks.filter((snack) => snack.life > 0.02);
      for (const snack of pond.snacks) {
        snack.life -= 0.0015 * dt;
        ctx.beginPath();
        ctx.arc(snack.x, snack.y, 2.2, 0, TAU);
        ctx.fillStyle = `rgba(244, 198, 106, ${snack.life})`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(snack.x, snack.y, 5.5, 0, TAU);
        ctx.fillStyle = `rgba(244, 198, 106, ${snack.life * 0.16})`;
        ctx.fill();
      }

      pond.ripples = pond.ripples.filter((ripple) => ripple.life > 0.03);
      for (const ripple of pond.ripples) {
        ripple.radius += (0.75 + ripple.strength * 0.7) * dt;
        ripple.life -= 0.012 * dt;
        for (const offset of [0, 8]) {
          ctx.beginPath();
          ctx.ellipse(ripple.x, ripple.y, ripple.radius + offset, (ripple.radius + offset) * 0.48, -0.12, 0, TAU);
          ctx.strokeStyle = `rgba(223, 244, 233, ${ripple.life * (offset ? 0.13 : 0.32)})`;
          ctx.lineWidth = offset ? 0.7 : 1;
          ctx.stroke();
        }
      }

      // Soft surface glints pass over the fish like light on moving water.
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        const x = ((i * 139 + now * (0.012 + (i % 3) * 0.004)) % (width + 90)) - 45;
        const y = 16 + ((i * 47) % Math.max(24, height - 32));
        ctx.beginPath();
        ctx.ellipse(x, y, 10 + (i % 4) * 4, 1.4, -0.18, 0, TAU);
        ctx.strokeStyle = i % 2 ? '#c5e1d7' : '#e5d6a8';
        ctx.stroke();
      }
      ctx.restore();
    };

    renderOnce.current = (now) => render(now, 0);
    resize();
    render(performance.now(), 0);
    const observer = new ResizeObserver(() => {
      resize();
      render(performance.now(), 0);
    });
    observer.observe(frame);
    let previous = performance.now();
    const loop = (now: number) => {
      if (!visible || reducedMotion) return;
      const dt = clamp((now - previous) / 16.67, 0, 2.5);
      previous = now;
      render(now, dt);
      animation = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reducedMotion || animation) return;
      previous = performance.now();
      animation = requestAnimationFrame(loop);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        cancelAnimationFrame(animation);
        animation = 0;
      } else start();
    });
    visibility.observe(frame);

    return () => {
      cancelAnimationFrame(animation);
      renderOnce.current = null;
      observer.disconnect();
      visibility.disconnect();
    };
  }, []);

  return (
    <div
      ref={frameRef}
      className="koi-banner keep-colors relative isolate mx-2 h-48 w-auto cursor-crosshair overflow-hidden rounded-2xl shadow-[inset_0_0_50px_rgba(195,226,213,.08)] transition-[height,margin] duration-500 ease-out sm:mx-0 sm:h-64 sm:w-full md:h-80"
      onPointerDown={feed}
      onPointerMove={(event) => {
        if (event.buttons === 0) return;
        const bounds = frameRef.current?.getBoundingClientRect();
        if (!bounds) return;
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        pointer.current = { x, y, activeUntil: performance.now() + 500 };
        scene.current.ripples.push({ x, y, radius: 1, life: 0.55, strength: 0.42 });
      }}
    >
      <p className="sr-only">A calm koi pond. Tap the water to feed the koi and watch them swim toward the food.</p>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {!fed && <span className="pointer-events-none absolute bottom-3 right-4 text-[10px] tracking-wide text-white/45">tap the water to feed the koi</span>}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#071615]/30 to-transparent" aria-hidden="true" />
    </div>
  );
}
