// A snow-cloud hood round the profile picture, with a few snowflakes drifting about it.
// Drawn in a 200 box over a 136 picture (radius 68), so it reaches 32px past the picture on every side.
const C = 100;
const PICTURE = 68;
const RING = 74; // the puffs sit on this circle, partly over the picture's edge

/** A hood: big uneven puffs over the top and sides, shrinking to small ones at the bottom. Each puff is spaced by its own size. */
const PUFFS = (() => {
  const raw: { turn: number; r: number }[] = [];
  let turn = 0;
  for (let i = 0; turn < Math.PI * 2 && i < 60; i++) {
    const up = (1 + Math.cos(turn)) / 2; // 1 at the top, 0 at the bottom
    const r = 5.5 + 10 * up ** 0.8 + 1.6 * Math.sin(i * 2.3) + 0.9 * Math.sin(i * 5.1);
    raw.push({ turn, r });
    turn += (r * 1.2) / RING;
  }
  const fit = (Math.PI * 2) / turn; // close the ring exactly
  return raw.map(({ turn, r }, i) => {
    const t = turn * fit;
    const x = Math.sin(t);
    const y = -Math.cos(t);
    return {
      cx: +(C + x * RING).toFixed(1),
      cy: +(C + y * RING).toFixed(1),
      sx: +(C + x * (RING - r * 0.3)).toFixed(1),
      sy: +(C + y * (RING - r * 0.3)).toFixed(1),
      r: +r.toFixed(1),
      i,
    };
  });
})();

// Where the flakes are, as an angle clockwise from the top and a distance from the middle; then size, twinkle delay, whether it drifts down
const FLAKES: [number, number, number, number, boolean][] = [
  [-42, 95, 1.05, 0, false],
  [34, 96, 0.9, -1.2, true],
  [4, 97, 0.7, -2.1, false],
  [72, 93, 1.1, -0.6, false],
  [-78, 93, 0.85, -1.8, true],
  [148, 90, 0.8, -2.6, false],
  [-146, 92, 1, -0.3, true],
  [20, 98, 0.6, -1.5, false],
  [-118, 91, 0.7, -2.3, false],
].map(([deg, dist, size, delay, falls]) => {
  const t = ((deg as number) * Math.PI) / 180;
  return [+(C + Math.sin(t) * (dist as number)).toFixed(1), +(C - Math.cos(t) * (dist as number)).toFixed(1), size, delay, falls] as [number, number, number, number, boolean];
});
// And one on the picture itself
FLAKES.push([C - 30, C + 26, 0.65, -2.4, false]);

const FLAKE = 'M0-6V6M-5.2-3L5.2 3M5.2-3L-5.2 3M-1.6-4.4L0-2.6L1.6-4.4M-1.6 4.4L0 2.6L1.6 4.4';

export default function AvatarSnow() {
  return (
    <svg aria-hidden className="avatar-snow" viewBox="0 0 200 200" width="200" height="200" fill="none">
      <defs>
        <clipPath id="avatar-snow-inside">
          <circle cx={C} cy={C} r={PICTURE} />
        </clipPath>
      </defs>

      <g className="avatar-snow-hood">
        {/* The icy edge, then the white over it, so only the outside of the cloud keeps an outline */}
        {PUFFS.map((p) => (
          <circle key={`o${p.i}`} cx={p.cx} cy={p.cy} r={p.r} fill="#fff" stroke="#9ec9fb" strokeWidth="2.4" />
        ))}
        {PUFFS.map((p) => (
          <circle key={`w${p.i}`} cx={p.cx} cy={p.cy} r={p.r} fill="#fff" />
        ))}
        {/* A little blue in the folds, toward the picture */}
        {PUFFS.map((p) => (
          <circle key={`s${p.i}`} cx={p.sx} cy={p.sy} r={p.r * 0.7} fill="#dbe9fc" opacity="0.85" />
        ))}
        {/* The scalloped edge where the hood meets the picture */}
        <g clipPath="url(#avatar-snow-inside)">
          {PUFFS.map((p) => (
            <circle key={`i${p.i}`} cx={p.cx} cy={p.cy} r={p.r} stroke="#b7d3f5" strokeOpacity="0.8" strokeWidth="1" />
          ))}
        </g>
      </g>

      {FLAKES.map(([x, y, size, delay, falls], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
          <g className={falls ? 'avatar-snow-flake avatar-snow-fall' : 'avatar-snow-flake'} style={{ animationDelay: `${delay}s` }}>
            <path d={FLAKE} stroke="#a9d0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle r="1.3" fill="#fff" />
          </g>
        </g>
      ))}
    </svg>
  );
}
