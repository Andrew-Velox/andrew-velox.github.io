// Turns the hand-drawn avatar (scripts/avatar/source.png, black lines on white) into SVG strokes that can draw
// themselves on: the centre line of every stroke, smoothed, in a natural drawing order, with the eyes and the nose
// lifted out as their own shapes so they can move and blink.
//
//   node scripts/avatar/trace.mjs
//
// writes src/data/avatarSketch.ts. Redraw source.png and run it again to change the avatar.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, 'source.png');
const OUT = path.join(here, '../../src/data/avatarSketch.ts');

const { data, info } = await sharp(SRC).greyscale().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const ink = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) ink[i] = data[i] < 128 ? 1 : 0;
const inkArea = ink.reduce((a, b) => a + b, 0);

// --- components: lift the eyes and the nose out, they are drawn as their own shapes ---
const label = new Int32Array(W * H).fill(-1);
const comps = [];
for (let s = 0; s < W * H; s++) {
  if (!ink[s] || label[s] >= 0) continue;
  const id = comps.length, stack = [s], px = []; label[s] = id;
  while (stack.length) {
    const p = stack.pop(); px.push(p);
    const x = p % W, y = (p / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const q = ny * W + nx; if (ink[q] && label[q] < 0) { label[q] = id; stack.push(q); }
    }
  }
  comps.push(px);
}
const blobs = [];
for (const px of comps) {
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const p of px) { const x = p % W, y = (p / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const isEye = px.length > 1500 && px.length < 1800 && x1 - x0 < 60;
  const isNose = px.length < 100 && y0 > 500 && x0 > 590 && x0 < 620;
  if (isEye || isNose) {
    // principal axis of the blob
    let mx = 0, my = 0; for (const p of px) { mx += p % W; my += (p / W) | 0; } mx /= px.length; my /= px.length;
    let sxx = 0, syy = 0, sxy = 0; for (const p of px) { const dx = p % W - mx, dy = ((p / W) | 0) - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy); // of the long axis, from x
    let along = 0, across = 0; const ca = Math.cos(angle), sa = Math.sin(angle);
    for (const p of px) { const dx = p % W - mx, dy = ((p / W) | 0) - my; along = Math.max(along, Math.abs(dx * ca + dy * sa)); across = Math.max(across, Math.abs(-dx * sa + dy * ca)); }
    blobs.push({ kind: isEye ? 'eye' : 'nose', cx: +mx.toFixed(1), cy: +my.toFixed(1), angle: +(angle * 180 / Math.PI).toFixed(1), half: +along.toFixed(1), width: +(2 * across).toFixed(1) });
    for (const p of px) ink[p] = 0;
  }
}

/** The centre line of every stroke in an ink mask, as polylines in pixels. `scale` is the pen's size relative to
 * source.png, so the clean-up thresholds fit a smaller picture too. */
function centreLines(ink, W, H, scale = 1) {
  // --- Zhang-Suen thinning ---
  const img = Uint8Array.from(ink);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : img[y * W + x]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const pass of [0, 1]) {
      const kill = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (!img[y * W + x]) continue;
        const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const B = p.reduce((a, b) => a + b, 0);
        if (B < 2 || B > 6) continue;
        let A = 0; for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) A++;
        if (A !== 1) continue;
        if (pass === 0 ? (p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) : (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
        kill.push(y * W + x);
      }
      for (const k of kill) img[k] = 0;
      if (kill.length) changed = true;
    }
  }

  // remove staircase corners: a pixel whose only two neighbours touch each other diagonally adds nothing
  for (let again = true; again; ) {
    again = false;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (!img[y * W + x]) continue;
      const n = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && at(x + dx, y + dy)) n.push([dx, dy]);
      if (n.length !== 2) continue;
      const [a, b] = n;
      const orth = (v) => !v[0] !== !v[1];
      if (orth(a) && orth(b) && Math.abs(a[0] - b[0]) === 1 && Math.abs(a[1] - b[1]) === 1) { img[y * W + x] = 0; again = true; }
    }
  }
  // and, at a corner where three pixels make an L inside a longer run, drop the elbow
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!img[y * W + x]) continue;
    for (const [ax, ay, bx, by] of [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]]) {
      if (at(x + ax, y + ay) && at(x + bx, y + by) && !at(x + ax + bx, y + ay + by)) {
        // elbow pixel: removing it leaves its two arms touching diagonally; keep it only if something else hangs off it
        let others = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!(dx || dy) || (dx === ax && dy === ay) || (dx === bx && dy === by)) continue;
          if (at(x + dx, y + dy)) others++;
        }
        if (others <= 1) { img[y * W + x] = 0; break; }
      }
    }
  }
  // --- graph ---
  const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const nbrs = (p) => { const x = p % W, y = (p / W) | 0, out = []; for (const [dx, dy] of N8) if (at(x + dx, y + dy)) out.push((y + dy) * W + x + dx); return out; };
  const deg = (p) => nbrs(p).length;
  const isNode = (p) => deg(p) !== 2;
  const edgeKey = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
  const used = new Set();
  const edges = [];
  const walk = (start, next) => {
    const path = [start, next]; used.add(edgeKey(start, next));
    let prev = start, cur = next;
    while (!isNode(cur)) {
      const n = nbrs(cur).filter((q) => q !== prev && !used.has(edgeKey(cur, q)));
      if (!n.length) break;
      // prefer 4-neighbours first to avoid corner shortcuts
      n.sort((a, b) => (Math.abs(a - cur) === 1 || Math.abs(a - cur) === W ? 0 : 1) - (Math.abs(b - cur) === 1 || Math.abs(b - cur) === W ? 0 : 1));
      used.add(edgeKey(cur, n[0])); prev = cur; cur = n[0]; path.push(cur);
      if (cur === start) break;
    }
    return path;
  };
  for (let p = 0; p < W * H; p++) {
    if (!img[p] || !isNode(p)) continue;
    for (const q of nbrs(p)) if (!used.has(edgeKey(p, q))) edges.push(walk(p, q));
  }
  for (let p = 0; p < W * H; p++) { // loops without any node
    if (!img[p]) continue;
    for (const q of nbrs(p)) if (!used.has(edgeKey(p, q))) edges.push(walk(p, q));
  }
  const pts = (e) => e.map((p) => [p % W, (p / W) | 0]);
  let polys = edges.map(pts);

  // --- join edges into strokes: through junctions, continue the straightest way ---
  const near = (a, b, r) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= r;
  const dirAt = (poly, end, k = Math.max(3, Math.round(10 * scale))) => { // direction pointing out of the poly at that end
    const n = poly.length; const i = end === 0 ? 0 : n - 1; const j = end === 0 ? Math.min(n - 1, k) : Math.max(0, n - 1 - k);
    const dx = poly[i][0] - poly[j][0], dy = poly[i][1] - poly[j][1]; const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l];
  };
  // drop little spurs: short edges with a free end
  const ends = () => { const m = new Map(); polys.forEach((p, i) => [0, 1].forEach((e) => { const pt = e ? p[p.length - 1] : p[0]; const k = pt.join(','); if (!m.has(k)) m.set(k, []); m.get(k).push([i, e]); })); return m; };
  for (let round = 0; round < 3; round++) {
    const m = ends();
    const degreeNear = (pt) => { let c = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) c += (m.get((pt[0] + dx) + ',' + (pt[1] + dy)) || []).length; return c; };
    polys = polys.filter((p) => {
      if (p.length > Math.max(4, 14 * scale)) return true;
      const a = degreeNear(p[0]), b = degreeNear(p[p.length - 1]);
      return !((a === 1) !== (b === 1)); // spur: one end free, the other at a junction
    });
  }
  // merge greedily
  let merged = true;
  while (merged) {
    merged = false;
    let best = null;
    for (let i = 0; i < polys.length; i++) for (let ei = 0; ei < 2; ei++) for (let j = i + 1; j < polys.length; j++) for (let ej = 0; ej < 2; ej++) {
      const a = polys[i], b = polys[j];
      const pa = ei ? a[a.length - 1] : a[0], pb = ej ? b[b.length - 1] : b[0];
      if (!near(pa, pb, Math.max(2, 4 * scale))) continue;
      const da = dirAt(a, ei ? 1 : 0), db = dirAt(b, ej ? 1 : 0);
      const straight = -(da[0] * db[0] + da[1] * db[1]); // 1 when they carry on in line
      if (straight < 0.6) continue;
      if (!best || straight > best.s) best = { i, j, ei, ej, s: straight };
    }
    if (best) {
      let a = polys[best.i], b = polys[best.j];
      if (!best.ei) a = a.slice().reverse();
      if (best.ej) b = b.slice().reverse();
      polys[best.i] = a.concat(b);
      polys.splice(best.j, 1);
      merged = true;
    }
  }
  polys = polys.filter((p) => p.length > Math.max(3, 6 * scale));
  return polys;
}

let polys = centreLines(ink, W, H);

// --- Smooth: soften the pixel stairs, drop needless points, then curve through the rest ---
const rdp = (p, eps) => {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]];
  let idx = 0;
  let max = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d =
      Math.abs((b[1] - a[1]) * p[i][0] - (b[0] - a[0]) * p[i][1] + b[0] * a[1] - b[1] * a[0]) /
      (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    if (d > max) {
      max = d;
      idx = i;
    }
  }
  if (max <= eps) return [a, b];
  return rdp(p.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(p.slice(idx), eps));
};
const soften = (p) =>
  p.map((pt, i) => {
    if (i === 0 || i === p.length - 1) return pt;
    let sx = 0;
    let sy = 0;
    let c = 0;
    for (let k = -3; k <= 3; k++) {
      const q = p[Math.min(p.length - 1, Math.max(0, i + k))];
      sx += q[0];
      sy += q[1];
      c++;
    }
    return [sx / c, sy / c];
  });
const length = (p) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
const f = (v) => +v.toFixed(1);
/** Catmull-Rom through the points, written as cubic Béziers */
const curve = (p) => {
  if (p.length === 2) return `M${f(p[0][0])} ${f(p[0][1])}L${f(p[1][0])} ${f(p[1][1])}`;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
};

let strokes = polys.map((p) => ({ points: rdp(soften(p), 1.6), raw: p }));

// --- The crown. source.png cuts off the top of the head, so these strands finish it, in source.png's own coordinates
// (y below 0 is above the picture). They were measured from a full-head version of the same drawing, lined up by the
// eyes: a long arc from the hairline on the left, a spike, a curl over into a dip, and a second spike with a hooked
// tail, before the hairline on the right. Every sharp corner ends one stroke and starts the next, so it stays sharp.
const CROWN = [
  [[419.8, -2.8], [460, -16], [506.7, -21.5], [550, -17], [581.2, -7.2]],
  [[581.2, -7.2], [570, -30], [557.6, -52.5]],
  [[557.6, -52.5], [580, -46], [599.8, -33.9], [616, -18], [628.9, -2.8]],
  [[628.9, -2.8], [640, -15], [655.7, -21.5], [680, -25], [706.6, -24.6]],
  [[706.6, -24.6], [690, -12], [674.3, 0.3]],
];
strokes.push(...CROWN.map((points) => ({ points, raw: [] })));
const totalLength = strokes.reduce((a, s) => a + s.raw.length, 0);
const width = +(inkArea / (totalLength + 1) * 0.92).toFixed(1); // about the pen's width

// --- Order: a person would draw the head first (long outlines, then the hair sweeping round from the left), then
// the shirt from the collar down ---
const eyesY = blobs.filter((b) => b.kind === 'eye').reduce((a, b) => a + b.cy, 0) / 2;
const centre = [blobs.filter((b) => b.kind === 'eye').reduce((a, b) => a + b.cx, 0) / 2, eyesY];
const chinY = 600;
const mid = (p) => p[Math.floor(p.length / 2)];
const inHead = (s) => Math.min(...s.points.map((q) => q[1])) < chinY;
const around = (s) => {
  const m = mid(s.points);
  const a = Math.atan2(m[1] - centre[1], m[0] - centre[0]); // from the right, clockwise
  return (a - Math.PI * 0.75 + Math.PI * 4) % (Math.PI * 2); // start from the lower left, sweep up and over
};
const head = strokes.filter(inHead);
const body2 = strokes.filter((s) => !inHead(s));
const outlines = head.filter((s) => length(s.points) > 420).sort((a, b) => length(b.points) - length(a.points));
const detail = head.filter((s) => length(s.points) <= 420).sort((a, b) => around(a) - around(b));
const shirt = body2.sort((a, b) => Math.min(...a.points.map((q) => q[1])) - Math.min(...b.points.map((q) => q[1])));
strokes = [...outlines, ...detail, ...shirt];

// --- Timing: each stroke takes as long as its length needs, and starts before the last has quite finished ---
let clock = 0;
const timed = strokes.map((s) => {
  const len = length(s.points);
  const duration = +(0.18 + len / 1400).toFixed(2);
  const delay = +clock.toFixed(2);
  clock += duration * 0.55;
  return { d: curve(s.points), length: Math.round(len), delay, duration };
});
// Then the whole timeline is squeezed to about as long as people will watch it
const DRAW_IN = 3.4; // seconds
const squeeze = DRAW_IN / Math.max(...timed.map((s) => s.delay + s.duration));
for (const s of timed) {
  s.delay = +(s.delay * squeeze).toFixed(2);
  s.duration = +Math.max(0.12, s.duration * squeeze).toFixed(2);
}
const drawn = Math.max(...timed.map((s) => s.delay + s.duration));

// --- Frame ---
const all = strokes.flatMap((s) => s.points);
const pad = width * 2;
const x0 = Math.floor(Math.min(...all.map((p) => p[0])) - pad);
const y0 = Math.floor(Math.min(...all.map((p) => p[1])) - pad);
const x1 = Math.ceil(Math.max(...all.map((p) => p[0])) + pad);
const y1 = Math.ceil(Math.max(...all.map((p) => p[1])) + pad);

const eyes = blobs
  .filter((b) => b.kind === 'eye')
  .sort((a, b) => a.cx - b.cx)
  .map((b) => ({ x: b.cx, y: b.cy, angle: b.angle, length: +(2 * b.half - b.width).toFixed(1), width: b.width }));
const nose = blobs.find((b) => b.kind === 'nose');

// A square around the face, in source.png coordinates: what small round badges show
const FACE = { cx: 565, cy: 360, size: 580 };

const out = `// Generated by scripts/avatar/trace.mjs from scripts/avatar/source.png. Do not edit by hand: change the drawing
// and run \`node scripts/avatar/trace.mjs\` again.

export type SketchStroke = { d: string; length: number; delay: number; duration: number };
export type SketchEye = { x: number; y: number; angle: number; length: number; width: number };

export const AVATAR_SKETCH = {
  viewBox: '${x0} ${y0} ${x1 - x0} ${y1 - y0}',
  /** a square around the face, for small round badges */
  face: '${FACE.cx - FACE.size / 2} ${FACE.cy - FACE.size / 2} ${FACE.size} ${FACE.size}',
  strokeWidth: ${width},
  /** seconds until the last line is down */
  drawn: ${drawn.toFixed(2)},
  strokes: [
${timed.map((s) => `    { d: '${s.d}', length: ${s.length}, delay: ${s.delay}, duration: ${s.duration} },`).join('\n')}
  ] as SketchStroke[],
  /** left, then right: a pill along its long axis, angle in degrees from the x axis */
  eyes: [
${eyes.map((e) => `    { x: ${e.x}, y: ${e.y}, angle: ${e.angle}, length: ${e.length}, width: ${e.width} },`).join('\n')}
  ] as SketchEye[],
  nose: { x: ${nose.cx}, y: ${nose.cy}, angle: ${nose.angle}, length: ${+(2 * nose.half - nose.width).toFixed(1)}, width: ${nose.width} } as SketchEye,
};
`;
writeFileSync(OUT, out);
console.log(`${timed.length} strokes, pen ${width}, drawn in ${drawn.toFixed(2)}s -> ${path.relative(process.cwd(), OUT)}`);

// --- Icons: the face on a light round badge. At tab size the little strands only add noise, so the small icon keeps
// the longer lines, draws them heavier, and makes the eyes bolder; the home-screen icon is big enough for the whole head.
const APP = path.join(here, '../../src/app');
const icon = ({ minLength, weight, eyeScale, round, crop = FACE }) => {
  const { cx, cy, size } = crop;
  const r = size / 2;
  const pill = (b, k) => {
    const half = ((2 * b.half - b.width) * k) / 2;
    return `<path transform="translate(${b.cx} ${b.cy}) rotate(${b.angle})" d="M${f(-half)} 0L${f(half)} 0" stroke-width="${f(b.width * k)}"/>`;
  };
  const lines = timed.filter((s) => s.length >= minLength).map((s) => `<path d="${s.d}"/>`).join('');
  const face = blobs.filter((b) => b.kind === 'eye').map((b) => pill(b, eyeScale)).join('') + pill(nose, 1.4);
  const backdrop = round
    ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fafafa"/>`
    : `<rect x="${cx - r}" y="${cy - r}" width="${size}" height="${size}" fill="#fafafa"/>`;
  const clip = round ? `<clipPath id="c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx - r} ${cy - r} ${size} ${size}">${clip}${backdrop}<g${round ? ' clip-path="url(#c)"' : ''} fill="none" stroke="#111" stroke-width="${f(width * weight)}" stroke-linecap="round" stroke-linejoin="round">${lines}${face}</g></svg>`;
};
const small = icon({ minLength: 110, weight: 2.6, eyeScale: 2.4, round: true });
// Numbered, because the app folder allows only one plain icon file; the SVG first, the PNG for browsers without SVG icons
writeFileSync(path.join(APP, 'icon1.svg'), small + '\n');
await sharp(Buffer.from(small), { density: 300 }).resize(64, 64).png().toFile(path.join(APP, 'icon2.png'));
await sharp(Buffer.from(icon({ minLength: 0, weight: 2.6, eyeScale: 1.3, round: false, crop: { cx: 548, cy: 330, size: 820 } })), { density: 300 })
  .resize(180, 180)
  .png()
  .toFile(path.join(APP, 'apple-icon.png'));
console.log('icons -> src/app/icon1.svg, icon2.png, apple-icon.png');
