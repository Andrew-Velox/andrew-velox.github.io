'use client';

import React, { useEffect, useRef } from 'react';

// A fluffy ring round the profile picture, with a small gap at the bottom, a face on the top and a drawstring with a pompom on each side of the gap. Drawn in a 200 box over a 136 picture (radius 68).
const C = 100;
const OUTLINE = '#8aaee9';
const EDGE = 3.4; // the line round the fluff; half of it is covered by the white, so about 1.7 shows

// Where the ties sit, in pixels of the 200 box, moving both ties together.
// TIE_X: positive moves them in towards the middle of the gap, negative out towards the edge. TIE_Y: positive moves them down.
const TIE_X = -3;
const TIE_Y = 3;

const GAP = 0.3; // half of the opening at the bottom, in radians
const INNER = 58; // how close the ring comes to the middle, over the edge of the picture
const BUMP = 9; // every bump on both edges is a circle of this size, spaced the same, so the edge is even
const SPACING = 13;
const THIN = 18; // how thick the ring is at the gap (never less than two bumps)
const THICK = 36; // and over the top, where the face goes

/** How thick the ring is at an angle (0 is the top, going round to the gap): fluffy over the top, thinner towards the bottom */
const thickness = (angle: number) => THIN + (THICK - THIN) * ((1 + Math.cos(angle)) / 2);
const point = (angle: number, radius: number) => ({
  x: +(C + Math.sin(angle) * radius).toFixed(1),
  y: +(C - Math.cos(angle) * radius).toFixed(1),
});

const FROM = -(Math.PI - GAP);
const TO = Math.PI - GAP;

/** Evenly spaced bumps along one edge, from one end of the ring to the other */
function bumps(radiusAt: (angle: number) => number) {
  const raw: number[] = [];
  let angle = FROM;
  while (angle < TO) {
    raw.push(angle);
    angle += SPACING / radiusAt(angle);
  }
  const last = raw[raw.length - 1];
  const fit = (TO - FROM) / (last - FROM); // stretch so the last bump lands exactly on the other end, same as the first
  return raw.map((a) => {
    const t = FROM + (a - FROM) * fit;
    return point(t, radiusAt(t));
  });
}

const OUTER_BUMPS = bumps((angle) => INNER + thickness(angle) - BUMP);
const INNER_BUMPS = bumps(() => INNER + BUMP);

// The body of the ring between the two rows of bumps
const BODY = (() => {
  const steps = 90;
  const angles = Array.from({ length: steps + 1 }, (_, i) => FROM + ((TO - FROM) * i) / steps);
  const out = angles.map((a) => point(a, INNER + thickness(a) - BUMP));
  const back = angles.map((a) => point(a, INNER + BUMP)).reverse();
  return `M${[...out, ...back].map((q) => `${q.x} ${q.y}`).join('L')}Z`;
})();

// The ear: a tall fluffy lobe down the right side, overlapping the ring and the edge of the picture.
// EAR is its outline: cx, cy the middle, rx half of its width at the fullest, ry half of its height.
// It is a pear: thin at the top and fullest near the bottom. EAR_TOP is how wide the top is, as a share of the full width.
// Its bumps are the same circles as the ring's, evenly spaced along it.
const EAR = { cx: 157, cy: 91, rx: 19, ry: 52 };
const EAR_TOP = 0.62;
const EAR_BLANK = 0.12; // how far down the ear its inner line starts, as a share of its height (the ear itself starts at the top, inside the fluff)
const EAR_MELT = 24; // how many pixels the top of the ear takes to melt into the ring
const EAR_RAMP = 10; // how many pixels the line takes to fade in, so it starts softly inside the fluff
const EAR_JOIN = 0.8; // how far across the ear its edge line fades out towards the outside, where the ear joins the outer edge of the ring (0 is at the middle, 1 is at the outer edge)
const EAR_SQUARE = 0.6; // 1 is a smooth oval; lower makes the top and bottom edges flatter and squarer
const EAR_BODY = { rx: EAR.rx - BUMP, ry: EAR.ry - BUMP };
/** A point on the line the ear's bumps sit on, t going round from the top (0) clockwise */
const earAt = (t: number) => {
  const side = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** EAR_SQUARE;
  const up = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** EAR_SQUARE; // 1 at the top, -1 at the bottom
  const width = EAR_TOP + (1 - EAR_TOP) * ((1 - up) / 2); // thin at the top, full at the bottom
  return { x: EAR.cx + side * EAR_BODY.rx * width, y: EAR.cy - up * EAR_BODY.ry };
};
const EAR_BUMPS = (() => {
  // Walk round the line, then pick points that are the same distance apart along it
  const samples = 720;
  const lengths = [0];
  for (let i = 1; i <= samples; i++) {
    const a = earAt(((i - 1) / samples) * Math.PI * 2);
    const b = earAt((i / samples) * Math.PI * 2);
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = lengths[samples];
  const count = Math.round(total / SPACING);
  return Array.from({ length: count }, (_, k) => {
    const want = (k / count) * total;
    let i = 0;
    while (lengths[i + 1] < want) i++;
    const q = earAt(((i + (want - lengths[i]) / (lengths[i + 1] - lengths[i])) / samples) * Math.PI * 2);
    return { x: +q.x.toFixed(1), y: +q.y.toFixed(1) };
  });
})();
const EAR_OUTLINE = Array.from({ length: 73 }, (_, i) => earAt((i / 72) * Math.PI * 2));
const earPath = (points: { x: number; y: number }[]) => `M${points.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}Z`;
const EAR_PATH = earPath(EAR_OUTLINE);

// The drawstring is a short rope that really moves. Its shape at rest is the curve ROPE_PATH: it slopes down and outwards,
// then bends up into a pompom. Each frame the rope is pushed by a light breeze and, now and then, a gust that blows it
// across the picture (the same way for both ties); the points of the rope keep their distance from each other, are pulled back towards the rest shape
// by springs (weaker towards the loose end), and slow down a little, so it swings, whips after the gust and settles.
const ROPE_PATH = [[83, 164, 76, 169, 70, 177, 60, 178], [60, 178, 55, 178.5, 51, 177, 49, 174]];
const POM = { x: 44, y: 169, r: 8 }; // the pompom at rest; it hangs off the end of the rope
const ROPE_POINTS = 8; // pieces the rope is made of
const SPRING_ROOT = 0.12; // how hard the rope pulls back to its rest shape near the ring...
const SPRING_TIP = 0.03; // ...and at the loose end (lower is looser, more like liquid; higher is a stiffer cord)
const DAMPING = 0.9; // how much of its speed it keeps each frame (higher swings on longer when the wind drops; lower settles at once)
const ROPE_FLAP = 0.08; // how hard a fast wind makes the rope flutter
const WIND_DIRECTION = -1; // -1 blows to the left of the picture, as in the video; 1 to the right

/** Evenly spaced points along the rest curve, then the pompom */
const REST = (() => {
  const at = (c: number[], t: number) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * c[k] + 3 * u * u * t * c[2 + k] + 3 * u * t * t * c[4 + k] + t * t * t * c[6 + k]);
  };
  const dense: number[][] = [];
  for (const c of ROPE_PATH) for (let i = 0; i <= 80; i++) dense.push(at(c, i / 80));
  const run = [0];
  for (let i = 1; i < dense.length; i++) run.push(run[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const points = Array.from({ length: ROPE_POINTS + 1 }, (_, k) => {
    const want = (k / ROPE_POINTS) * run[run.length - 1];
    let i = 1;
    while (i < run.length - 1 && run[i] < want) i++;
    const f = (want - run[i - 1]) / (run[i] - run[i - 1] || 1);
    return [dense[i - 1][0] + (dense[i][0] - dense[i - 1][0]) * f, dense[i - 1][1] + (dense[i][1] - dense[i - 1][1]) * f];
  });
  return [...points, [POM.x, POM.y]]; // the last point is the pompom's middle
})();
const LENGTHS = REST.slice(1).map((q, i) => (i === ROPE_POINTS ? Math.hypot(q[0] - REST[ROPE_POINTS][0], q[1] - REST[ROPE_POINTS][1]) : Math.hypot(q[0] - REST[i][0], q[1] - REST[i][1])));
/** How far along the rope each point is, for laying it out straight */
const STREAM = (() => {
  const along = [0];
  for (let i = 1; i < REST.length; i++) along.push(along[i - 1] + LENGTHS[i - 1]);
  return along;
})();
const STREAM_SAG = 0.2; // how much the blown rope slopes down: 0 is level, bigger slopes more
const STREAM_CURL = 0.004; // how much it also curves down towards its end, so it streams like a ribbon and not a stick

// The wind never switches on and off. Like real wind it rises and falls all the time, smoothly, as a few slow waves of different
// lengths added together: now and then they line up into a strong gust, in between it eases down to a light breeze, and it is never
// quite still, so nothing stops short. It always blows the same way, and it never swings back and forth.
const WIND_WAVES: [number, number][] = [[9.1, 0.55], [5.3, 0.3], [2.9, 0.15]]; // seconds one wave takes, and how much it counts
const WIND_LULL = -0.5; // the waves add up to between about -1 and 1: below this the air is at its lightest...
const WIND_GALE = 0.7; // ...and above this it blows at full speed. Moving them together makes it windier or calmer overall
const WIND_FLOOR = 0.12; // the lightest the wind ever gets (0 is dead still)
const WIND_STRENGTH = 0.8; // how hard the snow is blown at full wind
const FLUTTER_HZ = [1.2, 3]; // how fast things flutter in a light wind and in a strong one
// Now and then the wind drops away to nothing and everything hangs still for a few seconds, then it comes back.
const CALM_SECONDS = [3, 4]; // how long the air is completely still
const CALM_EVERY = [9, 15]; // how long the wind blows between those spells
const CALM_EASE = 0.9; // seconds it takes to die away and to pick up again
const wind = { phases: WIND_WAVES.map(() => Math.random() * Math.PI * 2), kick: -100, flutter: 0, last: 0, calmFrom: -1, calmTo: -1, nextCalm: -1 };
const between = (range: number[]) => range[0] + Math.random() * (range[1] - range[0]);

/** The wind at time t (seconds). One wind for the ropes, ears and snow, so they all lean together. `blow` is its speed, 0 to 1.
    `lean` is how hard it presses things over: the push of wind grows with the square of its speed, so a light wind hardly leans
    anything and a fast one leans it a lot. `flutter` is a phase that turns faster the faster the wind is; things flap with it in
    proportion to the speed, so they wiggle in a strong wind and hang still in a weak one. `x` is the push across the picture
    (positive is to the right). Safe for every part to ask each frame. */
const windAt = (t: number) => {
  let wave = 0;
  WIND_WAVES.forEach(([seconds, share], i) => {
    wave += share * Math.sin((t * Math.PI * 2) / seconds + wind.phases[i]);
  });
  const level = Math.min(1, Math.max(0, (wave - WIND_LULL) / (WIND_GALE - WIND_LULL)));
  const strong = level * level * (3 - 2 * level); // eased, so it rises and falls softly
  const since = t - wind.kick; // a gust asked for by hand (the 'avatar-gust' event) rides on top
  // The calm spells: when one is due, the wind fades to nothing, stays at nothing for a few seconds, and fades back in
  if (wind.nextCalm < 0) wind.nextCalm = t + between(CALM_EVERY);
  if (t >= wind.nextCalm) {
    wind.calmFrom = t;
    wind.calmTo = t + CALM_EASE + between(CALM_SECONDS);
    wind.nextCalm = wind.calmTo + CALM_EASE + between(CALM_EVERY);
  }
  const fade = Math.min(1, Math.max(0, Math.min((t - wind.calmFrom) / CALM_EASE, (wind.calmTo + CALM_EASE - t) / CALM_EASE)));
  const still = fade * fade * (3 - 2 * fade); // 1 in the middle of a calm spell, 0 outside it
  const kicked = since > 0 && since < 3.2 ? Math.sin((Math.PI * Math.min(1, since / 0.6, (3.2 - since) / 0.9)) / 2) ** 2 : 0;
  const blown = (WIND_FLOOR + (1 - WIND_FLOOR) * strong) * (1 - still);
  const blow = Math.max(blown, kicked);
  if (t > wind.last) {
    if (wind.last && t - wind.last < 0.2) wind.flutter += (t - wind.last) * Math.PI * 2 * (FLUTTER_HZ[0] + (FLUTTER_HZ[1] - FLUTTER_HZ[0]) * blow);
    wind.last = t;
  }
  return { blow, lean: blow * blow, flutter: wind.flutter, x: blow * WIND_DIRECTION * WIND_STRENGTH };
};
const gustNow = () => {
  wind.kick = performance.now() / 1000;
};

/** The rope as a smooth line through its points */
const smooth = (q: number[][]) => {
  let d = `M${q[0][0].toFixed(2)} ${q[0][1].toFixed(2)}`;
  for (let i = 1; i < ROPE_POINTS; i++) {
    d += `Q${q[i][0].toFixed(2)} ${q[i][1].toFixed(2)} ${((q[i][0] + q[i + 1][0]) / 2).toFixed(2)} ${((q[i][1] + q[i + 1][1]) / 2).toFixed(2)}`;
  }
  return `${d}L${q[ROPE_POINTS][0].toFixed(2)} ${q[ROPE_POINTS][1].toFixed(2)}`;
};

/** A drawstring lying over the end of the ring, swinging in the wind. Drawn for the left side; the right side is this mirrored. */
function Tie({ mirrored = false }: { mirrored?: boolean }) {
  const edge = useRef<SVGPathElement>(null);
  const body = useRef<SVGPathElement>(null);
  const pom = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const svg = pom.current?.ownerSVGElement;
    if (!svg || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pos = REST.map((q) => [...q]);
    const prev = REST.map((q) => [...q]);
    let last = 0;
    let carry = 0;
    let frame = 0;
    let visible = true;
    const blownX = WIND_DIRECTION * (mirrored ? -1 : 1); // which way along the rope's own x the wind blows

    const step = (t: number) => {
      // As the wind comes up the rope is pulled from its rest shape towards one streaming out the way the wind blows
      // (the same screen direction for both ties; this one is drawn flipped on the right, so its x is flipped back)
      const w = windAt(t);
      const lean = w.lean;
      const flap = ROPE_FLAP * w.blow ** 1.5; // how hard the wind flutters it
      for (let i = 1; i < pos.length; i++) {
        const along = i / ROPE_POINTS;
        const k = SPRING_ROOT + (SPRING_TIP - SPRING_ROOT) * Math.min(1, along);
        const vx = (pos[i][0] - prev[i][0]) * DAMPING;
        const vy = (pos[i][1] - prev[i][1]) * DAMPING;
        prev[i][0] = pos[i][0];
        prev[i][1] = pos[i][1];
        const goalX = REST[i][0] + (REST[0][0] + blownX * STREAM[i] - REST[i][0]) * lean;
        const goalY = REST[i][1] + (REST[0][1] + STREAM_SAG * STREAM[i] + STREAM_CURL * STREAM[i] ** 2 - REST[i][1]) * lean;
        // the flutter runs along the rope from the knot to the pompom, and the loose end flaps most
        const wave = flap * (0.3 + 0.7 * along);
        pos[i][0] += vx + (goalX - pos[i][0]) * k + wave * 0.5 * Math.sin(w.flutter * 1.37 + along * 1.7);
        pos[i][1] += vy + (goalY - pos[i][1]) * k + wave * Math.sin(w.flutter - along * 2.4);
      }
      // Keep every piece the same length; the end by the ring does not move
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 1; i < pos.length; i++) {
          const a = i === ROPE_POINTS + 1 ? ROPE_POINTS : i - 1;
          const dx = pos[i][0] - pos[a][0];
          const dy = pos[i][1] - pos[a][1];
          const dist = Math.hypot(dx, dy) || 1;
          const fix = (dist - LENGTHS[i - 1]) / dist;
          const share = a === 0 ? 0 : 0.5;
          pos[i][0] -= dx * fix * (1 - share);
          pos[i][1] -= dy * fix * (1 - share);
          if (a !== 0) {
            pos[a][0] += dx * fix * share;
            pos[a][1] += dy * fix * share;
          }
        }
      }
    };
    const draw = () => {
      const d = smooth(pos);
      edge.current?.setAttribute('d', d);
      body.current?.setAttribute('d', d);
      pom.current?.setAttribute('cx', pos[ROPE_POINTS + 1][0].toFixed(2));
      pom.current?.setAttribute('cy', pos[ROPE_POINTS + 1][1].toFixed(2));
    };
    const tick = (ms: number) => {
      frame = requestAnimationFrame(tick);
      const t = ms / 1000;
      carry += Math.min(0.1, t - (last || t)); // fixed 60 steps a second, however fast the screen is
      last = t;
      while (carry >= 1 / 60) {
        step(performance.now() / 1000);
        carry -= 1 / 60;
      }
      draw();
    };
    const watch = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(frame);
      last = 0;
      if (visible) frame = requestAnimationFrame(tick);
    });
    watch.observe(svg);
    window.addEventListener('avatar-gust', gustNow);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener('avatar-gust', gustNow);
    };
  }, [mirrored]);

  const rope = smooth(REST);
  return (
    <g transform={`translate(${TIE_X} ${TIE_Y})`}>
      <path ref={edge} d={rope} stroke={OUTLINE} strokeWidth="8.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path ref={body} d={rope} stroke="#c9d8f0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle ref={pom} cx={POM.x} cy={POM.y} r={POM.r} fill="#eef2f8" stroke={OUTLINE} strokeWidth="2.2" />
    </g>
  );
}

// The ear is soft and hangs from its top, so it moves like the ropes do: a line down its middle (the spine) is a short chain
// that the wind pushes, springs pull back upright (weaker towards the loose bottom) and that keeps its length, so it bends and
// whips instead of turning stiffly. Every bump of the ear then moves with the part of the spine beside it.
const SPINE_POINTS = 6;
const SPINE_TOP = EAR.cy - EAR.ry + 8; // it hangs from here; the ring holds it
const SPINE_BOTTOM = EAR.cy + EAR.ry;
const SPINE_REST = Array.from({ length: SPINE_POINTS + 1 }, (_, i) => [EAR.cx, SPINE_TOP + ((SPINE_BOTTOM - SPINE_TOP) * i) / SPINE_POINTS]);
const SPINE_PIECE = (SPINE_BOTTOM - SPINE_TOP) / SPINE_POINTS;
const EAR_SPRING_TOP = 0.05; // how hard it pulls back upright near the top...
const EAR_SPRING_BOTTOM = 0.012; // ...and at the loose bottom (lower is floppier)
const EAR_DRAG = 0.9; // how much of its speed it keeps each frame (higher swings on longer when the wind drops; lower settles at once)
const EAR_FLAP = 0.025; // how hard a fast wind makes the ear flap
const EAR_SWING_UPWIND = 27; // how far, in degrees, the ear the wind hits first is blown over, in towards the face...
const EAR_SWING_DOWNWIND = 12; // ...and the other ear, which the wind carries out and away

/** Moves one ear. The left ear is the right one drawn flipped, so it reads the wind flipped back. Returns the elements to move. */
function useEar(mirrored: boolean) {
  const bumpsEdge = useRef<(SVGCircleElement | null)[]>([]);
  const bumpsWhite = useRef<(SVGCircleElement | null)[]>([]);
  const body = useRef<SVGPathElement>(null);

  useEffect(() => {
    const svg = body.current?.ownerSVGElement;
    if (!svg || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pos = SPINE_REST.map((q) => [...q]);
    const prev = SPINE_REST.map((q) => [...q]);
    let last = 0;
    let carry = 0;
    let frame = 0;
    const localDir = WIND_DIRECTION * (mirrored ? -1 : 1); // which way along the ear's own x the wind blows
    const swing = mirrored === WIND_DIRECTION > 0 ? EAR_SWING_UPWIND : EAR_SWING_DOWNWIND;

    const step = (t: number) => {
      // As the wind comes up the spine is pulled to a lean: turned about its top, towards the way the wind blows
      const w = windAt(t);
      const flap = EAR_FLAP * w.blow ** 1.5; // how hard the wind flaps it
      const turn = (-localDir * swing * w.lean * Math.PI) / 180;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      for (let i = 1; i < pos.length; i++) {
        const along = i / SPINE_POINTS;
        const k = EAR_SPRING_TOP + (EAR_SPRING_BOTTOM - EAR_SPRING_TOP) * along;
        const vx = (pos[i][0] - prev[i][0]) * EAR_DRAG;
        const vy = (pos[i][1] - prev[i][1]) * EAR_DRAG;
        prev[i][0] = pos[i][0];
        prev[i][1] = pos[i][1];
        const rx = SPINE_REST[i][0] - SPINE_REST[0][0];
        const ry = SPINE_REST[i][1] - SPINE_REST[0][1];
        pos[i][0] += vx + (SPINE_REST[0][0] + rx * cos - ry * sin - pos[i][0]) * k + flap * along * Math.sin(w.flutter * 0.7 - along * 1.6 + (mirrored ? 1.7 : 0));
        pos[i][1] += vy + (SPINE_REST[0][1] + rx * sin + ry * cos - pos[i][1]) * k;
      }
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 1; i < pos.length; i++) {
          const dx = pos[i][0] - pos[i - 1][0];
          const dy = pos[i][1] - pos[i - 1][1];
          const dist = Math.hypot(dx, dy) || 1;
          const fix = (dist - SPINE_PIECE) / dist;
          const share = i - 1 === 0 ? 0 : 0.5;
          pos[i][0] -= dx * fix * (1 - share);
          pos[i][1] -= dy * fix * (1 - share);
          if (share) {
            pos[i - 1][0] += dx * fix * share;
            pos[i - 1][1] += dy * fix * share;
          }
        }
      }
    };
    /** Where a point of the ear goes: it moves by however far the spine beside it has moved */
    const move = (q: { x: number; y: number }) => {
      const f = Math.min(1, Math.max(0, (q.y - SPINE_TOP) / (SPINE_BOTTOM - SPINE_TOP))) * SPINE_POINTS;
      const i = Math.min(SPINE_POINTS - 1, Math.floor(f));
      const m = f - i;
      return {
        x: q.x + (pos[i][0] + (pos[i + 1][0] - pos[i][0]) * m) - (SPINE_REST[i][0] + (SPINE_REST[i + 1][0] - SPINE_REST[i][0]) * m),
        y: q.y + (pos[i][1] + (pos[i + 1][1] - pos[i][1]) * m) - (SPINE_REST[i][1] + (SPINE_REST[i + 1][1] - SPINE_REST[i][1]) * m),
      };
    };
    const draw = () => {
      EAR_BUMPS.forEach((q, i) => {
        const m = move(q);
        for (const list of [bumpsEdge.current, bumpsWhite.current]) {
          list[i]?.setAttribute('cx', m.x.toFixed(2));
          list[i]?.setAttribute('cy', m.y.toFixed(2));
        }
      });
      body.current?.setAttribute('d', earPath(EAR_OUTLINE.map(move)));
    };
    const tick = (ms: number) => {
      frame = requestAnimationFrame(tick);
      const t = ms / 1000;
      carry += Math.min(0.1, t - (last || t));
      last = t;
      while (carry >= 1 / 60) {
        step(performance.now() / 1000);
        carry -= 1 / 60;
      }
      draw();
    };
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(tick);
    });
    watch.observe(svg);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [mirrored]);

  return { bumpsEdge, bumpsWhite, body };
}

const flip = `translate(${C * 2} 0) scale(-1 1)`;

// Snow: small six-armed flakes that fade in, turn and drift down a little, then fade out, and soft blurred dots that come and go
// round the edge. All of it is CSS (.avatar-fluff-flake, .avatar-fluff-dot), so it costs nothing in script.
const FLAKE_PATH = (() => {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const dir = [Math.sin(a), -Math.cos(a)];
    const at = (r: number, turn = 0, len = 0) => {
      const b = [dir[0] * r, dir[1] * r];
      const t = a + turn;
      return `${(b[0] + Math.sin(t) * len).toFixed(2)} ${(b[1] - Math.cos(t) * len).toFixed(2)}`;
    };
    d += `M0 0L${at(10)}`;
    for (const turn of [-0.95, 0.95]) d += `M${at(6.4)}L${at(6.4, turn, 3.4)}M${at(3.6)}L${at(3.6, turn, 2.2)}`;
  }
  return d;
})();
// x, y in the 200 box, size, seconds, delay, how far it drifts (x, y) and turns
const FLAKES: [number, number, number, number, number, number, number, number][] = [
  [100, 112, 1.5, 7.5, -1.5, 5, 14, 50],
  [62, 52, 1, 6.5, -4, -4, 12, -40],
  [158, 36, 0.8, 7, -2.5, 6, 12, 60],
  [134, 84, 0.9, 8, -5.5, 4, 13, -50],
  [70, 100, 0.8, 6, -0.5, -3, 10, 40],
  [142, 150, 1.1, 7, -3.5, 5, 14, -60],
  [36, 122, 0.8, 8.5, -6.5, -5, 12, 45],
  [172, 76, 0.7, 6.5, -1, 4, 11, -35],
  [112, 54, 0.9, 7.5, -7, 3, 12, 55],
  [88, 150, 0.7, 6, -2, -3, 10, -45],
];
// x, y, size, seconds, delay, drift x, drift y
const DOTS: [number, number, number, number, number, number, number][] = [
  [26, 44, 9, 8, -2, 4, 6],
  [176, 26, 8, 9, -5, -4, 5],
  [188, 128, 7, 7.5, -1, -3, -5],
  [20, 152, 8, 9, -6, 5, -4],
  [152, 182, 7, 8.5, -3.5, -4, -5],
  [52, 186, 6, 7, -0.5, 3, -6],
  [182, 164, 6, 8, -4.5, -3, 4],
];

const SNOW_SPEED = 26; // how fast, in pixels a second, the lightest flake is carried at full wind
const SNOW_REACH = 90; // the furthest a flake is carried from where it appeared
const SNOW_FALL = 0.45; // how much the wind carries snow down as well, next to across (1 is as fast as across)
const SNOW_INERTIA = 1.3; // seconds a flake takes to get up to the wind's speed, and to slow down after it drops (higher is heavier)
const SNOW_SINK = 2; // how fast, in pixels a second, snow settles downward even in still air
const SNOW_SWIRL = 0.8; // how much each flake is also lifted and dropped by the wind's slow eddies (0 is none)
const SNOW_CALM = 0.2; // how visible the snow is when the air is still; in a gust it comes up to full

/** Carries the snow with the wind. Each flake and dot is moved on by the wind while it blows and keeps going where it has got to;
    it does not come back when the wind drops. It fades away where it is, and the next one appears back at its starting place. */
function useSnowWind(svg: React.RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const el = svg.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const carried = new Map<Element, { x: number; y: number; vx: number; vy: number; weight: number; phase: number; slow: number }>();
    el.querySelectorAll('.avatar-fluff-blow').forEach((q, i) =>
      carried.set(q, {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        weight: parseFloat((q as SVGElement).style.getPropertyValue('--w')) || 1,
        phase: i * 1.9,
        slow: SNOW_INERTIA * (0.7 + ((i * 0.37) % 1) * 0.6), // each one takes its own time to get up to speed and to stop
      }),
    );
    let shown = 0;
    let last = 0;
    let frame = 0;
    const tick = (ms: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0);
      last = ms;
      const now = performance.now() / 1000;
      const w = windAt(now);
      shown += (w.blow - shown) * 0.08;
      el.style.setProperty('--gust', shown.toFixed(3));
      carried.forEach((flake, q) => {
        // The wind says how fast the air is moving; the flake has weight, so its own speed only catches up with the air's
        // a little at a time. When the wind drops the flake does not stop: it keeps going on its own speed and slows gradually.
        const eddy = 0.6 * Math.sin(now * 0.62 + flake.phase) + 0.4 * Math.sin(now * 1.1 + flake.phase * 2);
        const air = w.lean * SNOW_SPEED * flake.weight;
        const catchUp = 1 - Math.exp(-dt / flake.slow);
        flake.vx += (WIND_DIRECTION * air - flake.vx) * catchUp;
        flake.vy += (air * (SNOW_FALL + SNOW_SWIRL * eddy) + SNOW_SINK - flake.vy) * catchUp;
        flake.x += flake.vx * dt;
        flake.y += flake.vy * dt;
        if (Math.abs(flake.x) > SNOW_REACH) {
          flake.x = Math.sign(flake.x) * SNOW_REACH;
          flake.vx = 0;
        }
        if (Math.abs(flake.y) > SNOW_REACH) {
          flake.y = Math.sign(flake.y) * SNOW_REACH;
          flake.vy = 0;
        }
        (q as SVGElement).style.setProperty('--carry', flake.x.toFixed(1));
        (q as SVGElement).style.setProperty('--carry-y', flake.y.toFixed(1));
      });
    };
    // A flake that has just faded away starts again from its own place
    const again = (e: Event) => {
      const flake = carried.get((e.target as Element).parentElement as Element);
      if (flake) {
        flake.x = 0;
        flake.y = 0;
        flake.vx = 0;
        flake.vy = 0;
      }
    };
    el.addEventListener('animationiteration', again);
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(tick);
    });
    watch.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      el.removeEventListener('animationiteration', again);
    };
  }, [svg]);
}

/** Sent on window to make the face wink, e.g. by the victory hand: `window.dispatchEvent(new Event(WINK_EVENT))` */
export const WINK_EVENT = 'avatar-fluff-wink';
const WINK_MS = 900; // as long as the hand stays raised after a tap; another wink while winking holds it longer

/** Winks while the svg has data-wink; the look of it is in globals.css */
function useWink(svg: React.RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    let timer: number | undefined;
    const wink = () => {
      el.setAttribute('data-wink', '');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => el.removeAttribute('data-wink'), WINK_MS);
    };
    window.addEventListener(WINK_EVENT, wink);
    return () => {
      window.removeEventListener(WINK_EVENT, wink);
      window.clearTimeout(timer);
    };
  }, [svg]);
}

// A four-pointed sparkle, 9 across, centred on 0 0
const SPARK_PATH = 'M0-4.5Q.7-.7 4.5 0Q.7.7 0 4.5Q-.7.7-4.5 0Q-.7-.7 0-4.5Z';

export default function AvatarFluff() {
  const svg = useRef<SVGSVGElement>(null);
  useSnowWind(svg);
  useWink(svg);
  const ears = [
    { mirrored: false, ...useEar(false) },
    { mirrored: true, ...useEar(true) },
  ];

  return (
    <svg ref={svg} aria-hidden className="avatar-fluff" style={{ '--snow-calm': SNOW_CALM } as React.CSSProperties} viewBox="0 0 200 200" width="200" height="200" fill="none">
      <defs>
        {/* Bluer next to the picture, white at the outer edge, like fur seen from above */}
        {/* The ear is bluer on the side next to the face and white on the outside */}
        {/* The ear's edge line starts inside the fluff: nothing above EAR_BLANK of the way down, then it fades in over EAR_RAMP pixels */}
        <linearGradient id="avatar-fluff-ear-fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={EAR.cy - EAR.ry + EAR.ry * 2 * EAR_BLANK} y2={EAR.cy - EAR.ry + EAR.ry * 2 * EAR_BLANK + EAR_RAMP}>
          <stop offset="0" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id="avatar-fluff-ear-mask" maskUnits="userSpaceOnUse" x="-100" y="-300" width="500" height="900">
          <rect x="-100" y="-300" width="500" height="900" fill="url(#avatar-fluff-ear-fade)" />
        </mask>
        {/* The top of the ear's fill melts into the ring too, over EAR_MELT pixels, so no patch shows where the ear starts */}
        <linearGradient id="avatar-fluff-ear-melt" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={EAR.cy - EAR.ry} y2={EAR.cy - EAR.ry + EAR_MELT}>
          <stop offset="0" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id="avatar-fluff-ear-melt-mask" maskUnits="userSpaceOnUse" x="-100" y="-300" width="500" height="900">
          <rect x="-100" y="-300" width="500" height="900" fill="url(#avatar-fluff-ear-melt)" />
        </mask>
        {/* ...and on the outside the line dissolves into the ring, so the ear joins the ring's own outer edge instead of having a second one */}
        <linearGradient id="avatar-fluff-ear-join" gradientUnits="userSpaceOnUse" y1="0" y2="0" x1={EAR.cx} x2={EAR.cx + EAR.rx * EAR_JOIN}>
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="avatar-fluff-ear-side" maskUnits="userSpaceOnUse" x="-100" y="-300" width="500" height="900">
          <rect x="-100" y="-300" width="500" height="900" fill="url(#avatar-fluff-ear-join)" />
        </mask>
        <linearGradient id="avatar-fluff-ear" gradientUnits="userSpaceOnUse" x1={EAR.cx - EAR.rx} y1="0" x2={EAR.cx + EAR.rx} y2="0">
          <stop offset="0.05" stopColor="#e9f1fc" />
          <stop offset="0.6" stopColor="#fff" />
        </linearGradient>
        <radialGradient id="avatar-fluff-fill" gradientUnits="userSpaceOnUse" cx={C} cy={C} r="90">
          <stop offset="0.62" stopColor="#dce8f9" />
          <stop offset="0.9" stopColor="#fff" />
        </radialGradient>
      </defs>
      {/* The icy edge first, then the white over it, so only the outside of the ring keeps an outline. The ears come after, edge then white, so each shows its whole edge over the ring */}
      {[...OUTER_BUMPS, ...INNER_BUMPS].map((q, i) => (
        <circle key={`o${i}`} cx={q.x} cy={q.y} r={BUMP} fill="#fff" stroke={OUTLINE} strokeWidth={EDGE} />
      ))}
      {[...OUTER_BUMPS, ...INNER_BUMPS].map((q, i) => (
        <circle key={`w${i}`} cx={q.x} cy={q.y} r={BUMP} fill="url(#avatar-fluff-fill)" />
      ))}
      <path d={BODY} fill="url(#avatar-fluff-fill)" />
      {ears.map((ear) => (
        <g key={`edge${ear.mirrored}`} transform={ear.mirrored ? flip : undefined}>
          <g mask="url(#avatar-fluff-ear-side)">
            <g mask="url(#avatar-fluff-ear-mask)">
            {EAR_BUMPS.map((q, i) => (
              <circle key={i} ref={(el) => { ear.bumpsEdge.current[i] = el; }} cx={q.x} cy={q.y} r={BUMP} fill="#fff" stroke={OUTLINE} strokeWidth={EDGE} />
            ))}
            </g>
          </g>
        </g>
      ))}
      {ears.map((ear) => (
        <g key={`white${ear.mirrored}`} transform={ear.mirrored ? flip : undefined}>
          <g mask="url(#avatar-fluff-ear-melt-mask)">
            {EAR_BUMPS.map((q, i) => (
              <circle key={i} ref={(el) => { ear.bumpsWhite.current[i] = el; }} cx={q.x} cy={q.y} r={BUMP} fill="url(#avatar-fluff-ear)" />
            ))}
            <path ref={ear.body} d={EAR_PATH} fill="url(#avatar-fluff-ear)" />
          </g>
        </g>
      ))}

      {/* The face, on the fluffy top */}
      <g className="avatar-fluff-squint">
        <ellipse className="avatar-fluff-eye" cx={C - 22} cy="22" rx="3.2" ry="5" fill="#5f84dc" />
      </g>
      {/* The eye on the hand's side is the one that winks: it shuts into a happy ^, its cheek blushes and two sparkles pop out */}
      <g className="avatar-fluff-wink-eye">
        <g className="avatar-fluff-squint">
          <ellipse className="avatar-fluff-eye" cx={C + 22} cy="22" rx="3.2" ry="5" fill="#5f84dc" />
        </g>
      </g>
      <path className="avatar-fluff-wink-lid" d={`M${C + 17} 24Q${C + 22} 16.5 ${C + 27} 24`} stroke="#5f84dc" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx={C - 34} cy="31" rx="7.5" ry="4.2" fill="#f6bfd2" opacity="0.8" />
      <ellipse className="avatar-fluff-wink-blush" cx={C + 34} cy="31" rx="7.5" ry="4.2" fill="#f6bfd2" opacity="0.8" />
      <g transform={`translate(${C + 34} 12)`}>
        <path className="avatar-fluff-wink-spark" d={SPARK_PATH} fill="#fff" stroke="#f3a3c2" strokeWidth="1.2" strokeLinejoin="round" />
      </g>
      <g transform={`translate(${C + 42} 21) scale(0.55)`}>
        <path className="avatar-fluff-wink-spark avatar-fluff-wink-spark-late" d={SPARK_PATH} fill="#fff" stroke="#8aaee9" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <path d={`M${C - 4.5} 28Q${C - 2.2} 32.5 ${C} 29Q${C + 2.2} 32.5 ${C + 4.5} 28`} stroke="#8a93b8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

      {/* Soft dots and snowflakes, over everything */}
      <defs>
        <filter id="avatar-fluff-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <path id="avatar-fluff-flake" d={FLAKE_PATH} />
      </defs>
      <g filter="url(#avatar-fluff-soft)">
        {DOTS.map(([x, y, r, seconds, delay, dx, dy], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className="avatar-fluff-blow" style={{ '--w': 0.45 } as React.CSSProperties}>
            <circle
              className="avatar-fluff-dot"
              r={r}
              fill="#cdd5e6"
              style={{ '--d': `${seconds}s`, '--delay': `${delay}s`, '--dx': `${Math.abs(dx) * 2 * WIND_DIRECTION}px`, '--dy': `${dy}px` } as React.CSSProperties}
            />
            </g>
          </g>
        ))}
      </g>
      {FLAKES.map(([x, y, size, seconds, delay, dx, dy, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
          <g className="avatar-fluff-blow" style={{ '--w': (1.3 / size).toFixed(2) } as React.CSSProperties}>
          <g
            className="avatar-fluff-flake"
            style={{ '--d': `${seconds}s`, '--delay': `${delay}s`, '--dx': `${Math.abs(dx) * 3 * WIND_DIRECTION}px`, '--dy': `${dy}px`, '--turn': `${turn * 0.4}deg` } as React.CSSProperties}
          >
            <use href="#avatar-fluff-flake" stroke="#8aaee9" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
            <use href="#avatar-fluff-flake" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
          </g>
          </g>
        </g>
      ))}

      {/* The ties lie over the ring */}
      <Tie />
      <g transform={`translate(${C * 2} 0) scale(-1 1)`}>
        <Tie mirrored />
      </g>
    </svg>
  );
}
