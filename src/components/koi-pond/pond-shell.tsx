import { useId } from "react";

/*
  The koi pond's frame: water colour, the net of sunlight on the pond floor and
  whatever sits on top (the signature). It renders straight away with the page,
  while the living pond (fish and water physics) loads once the page is idle and
  takes its place, same size, so nothing moves.
*/

export const POND_CLASS = "koi-pond keep-colors group/pond relative mx-2 h-48 w-auto cursor-crosshair overflow-hidden rounded-2xl sm:mx-0 sm:h-64 sm:w-full md:h-80";
export const POND_STYLE = { backgroundColor: "rgb(var(--water))", boxShadow: "inset 0 0 40px rgb(var(--line) / 0.06)" };

/** Size of the repeating tile and of one cell of the net. */
const TILE_W = 496;
const TILE_H = 310;
const CELL = 62;

type Point = [number, number];

/**
 * The outlines of the cells: each is the area closer to its own point than to
 * any other. Seeded, so the server and the browser draw exactly the same net.
 */
const NET = (() => {
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cols = TILE_W / CELL;
  const rows = TILE_H / CELL;
  const points: Point[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) points.push([(x + 0.1 + 0.8 * rand()) * CELL, (y + 0.1 + 0.8 * rand()) * CELL]);
  }
  // Copies on all sides, so cells at the edges join up with the next tile.
  const all: Point[] = [];
  for (const dx of [-TILE_W, 0, TILE_W]) {
    for (const dy of [-TILE_H, 0, TILE_H]) for (const [x, y] of points) all.push([x + dx, y + dy]);
  }

  // Bends straight walls into wavy ones. It repeats with the tile.
  const warp = ([x, y]: Point) => {
    const wx = x + Math.sin((y / TILE_H) * Math.PI * 6) * 6;
    const wy = y + Math.sin((x / TILE_W) * Math.PI * 8) * 6;
    return `${Math.round(wx)} ${Math.round(wy)}`;
  };

  // Include cells just outside the tile: they reach into it.
  return all
    .filter(([x, y]) => x > -CELL && x < TILE_W + CELL && y > -CELL && y < TILE_H + CELL)
    .map(([px, py]) => {
      // Start with a big square and trim it halfway to every neighbour.
      let cell: Point[] = [[px - 130, py - 130], [px + 130, py - 130], [px + 130, py + 130], [px - 130, py + 130]];
      for (const [qx, qy] of all) {
        if ((qx === px && qy === py) || Math.hypot(qx - px, qy - py) > 260) continue;
        const side = ([x, y]: Point) => (x - (px + qx) / 2) * (qx - px) + (y - (py + qy) / 2) * (qy - py);
        const next: Point[] = [];
        cell.forEach((a, i) => {
          const b = cell[(i + 1) % cell.length];
          const sa = side(a);
          const sb = side(b);
          if (sa <= 0) next.push(a);
          if (sa < 0 !== sb < 0) {
            const t = sa / (sa - sb);
            next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          }
        });
        cell = next;
      }
      // Walk each wall in small steps so the bend shows.
      const steps = cell.flatMap((a, i) => {
        const b = cell[(i + 1) % cell.length];
        return Array.from({ length: 4 }, (_, k) => warp([a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4]));
      });
      return `M${steps.join("L")}Z`;
    })
    .join("");
})();

/** The pond floor. (The name is kept so the living pond needs no change.) */
export function PondWaves() {
  const id = useId();
  const net = `${id}net`;
  const shade = `${id}shade`;
  const lines = `${id}lines`;
  return (
    <svg className="pond-net pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {/* Blue light on dark water, white light by day */}
      <style>{".light .pond-net{--net:255 255 255}"}</style>
      <defs>
        {/* Written once and drawn three times: it is by far the longest thing in the page */}
        <path id={lines} d={NET} />
        <pattern id={net} width={TILE_W} height={TILE_H} patternUnits="userSpaceOnUse">
          <g fill="none" strokeLinejoin="round" style={{ stroke: "rgb(var(--net, 74 151 245))" }}>
            {/* Wide faint strokes under a thin one make a soft glow */}
            <use href={`#${lines}`} strokeWidth="9" strokeOpacity="0.05" />
            <use href={`#${lines}`} strokeWidth="4" strokeOpacity="0.09" />
            <use href={`#${lines}`} strokeWidth="1.4" strokeOpacity="0.22" />
          </g>
        </pattern>
        {/* Dims the net in places, as if the light were uneven */}
        <radialGradient id={shade} cx="0.42" cy="0.55" r="0.5">
          <stop offset="0" style={{ stopColor: "rgb(var(--water))" }} stopOpacity="0.7" />
          <stop offset="1" style={{ stopColor: "rgb(var(--water))" }} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${net})`} />
      <rect width="100%" height="100%" fill={`url(#${shade})`} />
    </svg>
  );
}

export default function PondShell({ children }: { children?: React.ReactNode }) {
  return (
    <div className={POND_CLASS} style={POND_STYLE}>
      <PondWaves />
      {children}
    </div>
  );
} 