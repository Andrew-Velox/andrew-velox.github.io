"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Season } from "../../lib/season";
import { MOMIJI, SAKURA, TSUBAKI } from "../../lib/shapes";

type XY = [number, number];

// Where blossoms / leaves sit, in the SVG's 320×170 space (twig tips and along the limb).
const SPOTS: XY[] = [
  [108, 2], [146, 78], [214, 24], [216, 94], [44, 58], [266, 72],
  [88, 16], [178, 46], [238, 62], [128, 28], [62, 22], [198, 40],
];
// Camellias are big blooms, so winter has only a few.
const WINTER_SPOTS: XY[] = [SPOTS[0], SPOTS[2], SPOTS[4], SPOTS[7], SPOTS[3]];

/** A filled, tapering brush stroke along a cubic curve, `from` wide at the start and `to` at the tip. */
function brush(a: XY, b: XY, c: XY, d: XY, from: number, to: number) {
  const STEPS = 12;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const u = 1 - t;
    const at = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    const slope = (k: 0 | 1) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
    const length = Math.hypot(slope(0), slope(1)) || 1;
    const half = (from + (to - from) * t) / 2;
    const nx = (-slope(1) / length) * half;
    const ny = (slope(0) / length) * half;
    left.push(`${(at(0) + nx).toFixed(2)} ${(at(1) + ny).toFixed(2)}`);
    right.unshift(`${(at(0) - nx).toFixed(2)} ${(at(1) - ny).toFixed(2)}`);
  }
  return `M${left.join(" L")} L${right.join(" L")} Z`;
}

const LIMB = "M-12 8 C60 6 130 20 200 42 C230 52 252 60 268 71 C250 65 226 58 198 50 C128 30 60 20 -12 24 Z";
const WOOD = [
  LIMB,
  // Twigs
  brush([66, 15], [84, 7], [96, 3], [108, 2], 4.2, 1),
  brush([116, 24], [132, 44], [140, 60], [146, 78], 4, 0.9),
  brush([164, 37], [184, 30], [200, 26], [214, 24], 3.6, 0.9),
  brush([200, 48], [214, 66], [218, 80], [216, 94], 3.2, 0.8),
  brush([36, 17], [46, 34], [48, 46], [44, 58], 3.6, 0.9),
  // Short spurs
  brush([90, 7], [92, 1], [94, -3], [99, -6], 1.8, 0.6),
  brush([138, 57], [147, 58], [153, 61], [157, 66], 1.8, 0.6),
  brush([232, 57], [240, 49], [247, 46], [255, 46], 2, 0.6),
];
const SPUR_TIPS: XY[] = [[99, -6], [157, 66], [255, 46]];

const MAPLE_D =
  "M-0.15 0.26 L-0.89 0.33 L-0.41 0.06 L-0.82 -0.57 L-0.19 -0.41 L0 -1.15 L0.19 -0.41 L0.82 -0.57 L0.41 0.06 L0.89 0.33 L0.15 0.26 L0.06 0.95 L-0.06 0.95 Z";
/** A sakura petal, notched at the tip. */
const PETAL_D = "M0 0 C-2.2 -1.4 -4.6 -4.6 -3 -6.8 C-2 -8 -0.8 -7.4 0 -6.2 C0.8 -7.4 2 -8 3 -6.8 C4.6 -4.6 2.2 -1.4 0 0 Z";
const LEAF_D = "M0 0 C3 -4.2 9.5 -4 14.5 0 C9.5 4 3 4.2 0 0 Z";
const AROUND = [0, 72, 144, 216, 288];

function Blossom({ i }: { i: number }) {
  const fill = SAKURA[i % SAKURA.length];
  return (
    <g transform={`rotate(${i * 23})`}>
      {AROUND.map((deg) => (
        <path key={deg} d={PETAL_D} fill={fill} stroke="#E08DA3" strokeWidth="0.35" transform={`rotate(${deg})`} />
      ))}
      {AROUND.map((deg) => (
        <g key={deg} transform={`rotate(${deg + 36})`}>
          <line y2="-3.2" stroke="#C4506F" strokeWidth="0.35" />
          <circle cy="-3.4" r="0.55" fill="#F2C45A" />
        </g>
      ))}
      <circle r="1.1" fill="#C4506F" />
    </g>
  );
}

function Leaves({ i }: { i: number }) {
  return (
    <g>
      {[-35, 25, 85].map((deg, j) => (
        <g key={deg} transform={`rotate(${deg + i * 17}) scale(${j === 1 ? 1 : 0.85})`}>
          <path d={LEAF_D} fill={j === 1 ? "#6FA8E6" : "#4A83C6"} />
          <path d="M1 0 Q7 -0.6 12.5 0" fill="none" stroke="#D6E9FB" strokeWidth="0.45" opacity="0.7" />
        </g>
      ))}
    </g>
  );
}

/** Winter camellia (tsubaki): a red bloom with gold stamens and two glossy leaves. */
function Camellia({ i }: { i: number }) {
  const red = TSUBAKI[i % TSUBAKI.length];
  return (
    <g>
      {[i * 37 - 20, i * 37 + 160].map((deg) => (
        <g key={deg} transform={`rotate(${deg})`}>
          <path d={LEAF_D} fill="#1F4E86" transform="scale(0.95)" />
          <path d="M2 -0.4 Q7 -2 11 -0.6" fill="none" stroke="#8CC0FC" strokeWidth="0.5" opacity="0.6" />
        </g>
      ))}
      {AROUND.map((deg) => (
        <circle key={deg} cy="-3" r="3.4" fill={red} stroke="rgb(70 0 10 / 0.35)" strokeWidth="0.45" transform={`rotate(${deg + i * 19})`} />
      ))}
      <circle r="2.5" fill="#F4C542" />
      {AROUND.map((deg) => (
        <circle key={deg} cy="-1.4" r="0.55" fill="#FFE9A3" transform={`rotate(${deg})`} />
      ))}
      {/* A cap of snow on top */}
      <path d="M-4.6 -4.4 C-4 -7.6 3 -8.2 4 -4.8 C2 -5.8 0.5 -4 -1.4 -5 C-2.6 -5.4 -3.6 -4.4 -4.6 -4.4 Z" fill="#FBFCFE" />
    </g>
  );
}

function Momiji({ i }: { i: number }) {
  return (
    <g>
      <path d={MAPLE_D} fill={MOMIJI[i % MOMIJI.length]} transform={`rotate(${i * 29}) scale(6.4)`} />
      <path d={MAPLE_D} fill={MOMIJI[(i + 1) % MOMIJI.length]} transform={`translate(6 4) rotate(${i * 29 + 70}) scale(4.6)`} />
      {/* Veins on the front leaf */}
      <path
        d="M0 0.3 L0 -0.8 M0 0.1 L0.55 -0.35 M0 0.1 L-0.55 -0.35"
        fill="none"
        stroke="rgb(255 235 200 / 0.55)"
        strokeWidth="0.07"
        transform={`rotate(${i * 29}) scale(6.4)`}
      />
    </g>
  );
}

/** Snow lying along the top of the limb and twigs. */
function Snow() {
  return (
    <g fill="#FBFCFE" style={{ filter: "drop-shadow(0 1px 0 rgb(120 140 160 / 0.45))" }}>
      <path d="M-12 8 C60 5.5 130 19 200 41 C230 51 252 60 268 71 C248 61 226 55 199 45.5 C130 24 60 11 -12 13 Z" />
      {[[30, 9.4, 13, 1.9], [92, 14.4, 16, 2], [152, 27, 13, 1.9], [228, 52, 10, 1.5]].map(([x, y, rx, ry]) => (
        <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${x / 14} ${x} ${y})`} />
      ))}
      <path d="M72 13 C84 5 96 2 107 1 M167 34 C184 27 200 24 213 23" fill="none" stroke="#FBFCFE" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

/**
 * An ink-brush branch reaching over the pond from the top-left corner. Its
 * foliage follows the season; it sways gently and is purely decorative.
 */
export default function Branch({ season }: { season: Season | null }) {
  const still = useReducedMotion();
  const spots = season === "winter" ? WINTER_SPOTS : SPOTS;

  return (
    <svg
      viewBox="-12 -12 332 150"
      className="pointer-events-none absolute left-0 top-0 w-[48%] max-w-[330px] overflow-visible"
      aria-hidden="true"
    >
      <g className="branch-sway">
        {/* The limb's shadow on the water below */}
        <g transform="translate(7 15)" fill="rgb(10 30 60 / 0.16)" style={{ filter: "blur(2.5px)" }}>
          {WOOD.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>

        {/* Limb and twigs, brushed in ink */}
        <g fill="rgb(var(--ink) / 0.86)">
          {WOOD.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {/* Dry-brush streaks in the bark */}
        <g fill="none" stroke="rgb(255 255 255 / 0.2)" strokeWidth="0.8" strokeLinecap="round">
          <path d="M2 14 C30 13 52 15 74 19" />
          <path d="M96 23 C112 26 126 29 140 33" />
          <path d="M184 43 C196 46 208 50 220 54" />
        </g>

        {season === "winter" && <Snow />}

        {/* Closed buds at the tips of the spurs */}
        {season &&
          season !== "autumn" &&
          SPUR_TIPS.map(([x, y]) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r="2.2"
              fill={season === "spring" ? SAKURA[0] : season === "winter" ? TSUBAKI[0] : "#6FA8E6"}
            />
          ))}

        <AnimatePresence>
          {season &&
            spots.map(([x, y], i) => (
              <motion.g
                key={`${season}-${i}`}
                initial={still ? false : { opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={still ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0 }}
                transition={{ delay: 0.03 * i, type: "spring", stiffness: 260, damping: 18 }}
                style={{ x, y }}
              >
                {/* Slight size differences, so no two clusters look stamped */}
                <g transform={`scale(${(0.86 + ((i * 7) % 5) * 0.07).toFixed(2)})`}>
                  {season === "spring" && <Blossom i={i} />}
                  {season === "summer" && <Leaves i={i} />}
                  {season === "autumn" && <Momiji i={i} />}
                  {season === "winter" && <Camellia i={i} />}
                </g>
              </motion.g>
            ))}
        </AnimatePresence>
      </g>
    </svg>
  );
}