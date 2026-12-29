// The front view of a house, as data: line paths in a 560 x 252 window. Drawn by House.tsx. A
// drawing of a house, not of the client's: there are no measurements on it.

type P = [number, number];

const line = (...points: P[]) => "M" + points.map(([x, y]) => `${x} ${y}`).join("L");
const shape = (...points: P[]) => `${line(...points)}Z`;
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
/** n places between a and b, evenly. */
const between = (a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i) => Number((a + ((b - a) * (i + 1)) / (n + 1)).toFixed(1)));

export interface Pane {
  x: number;
  y: number;
  w: number;
  h: number;
  d: string;
}

/** A window: glass, frame, bars and sill. */
const pane = (x: number, y: number, w: number, h: number, cols = 2, rows = 2): Pane => ({
  x,
  y,
  w,
  h,
  d:
    box(x, y, w, h) +
    box(x - 3, y - 3, w + 6, h + 6) +
    between(x, x + w, cols - 1).map((v) => line([v, y], [v, y + h])).join("") +
    between(y, y + h, rows - 1).map((v) => line([x, v], [x + w, v])).join("") +
    line([x - 6, y + h + 6], [x + w + 6, y + h + 6]),
});

export const GROUND = 282;

export interface Part {
  name: string;
  /** When its lines start, 0 to 1. */
  at: number;
  /** Its outline, filled: it hides what stands behind. */
  body?: string;
  roof?: boolean;
  tone?: number;
  d?: string;
  /** Finer lines: siding, shingles. */
  thin?: string;
  /** Small panes that light up: x, y, width, height. */
  lit?: [number, number, number, number][];
  windows?: Pane[];
}

/** Construction lines, gone once the house stands. */
export const GUIDES = [
  line([92, 92], [634, 92]),
  line([92, 170], [634, 170]),
  line([228, 46], [228, 290]),
  line([150, 60], [150, 290]),
  line([598, 120], [598, 290]),
];

export const GROUND_LINE = line([84, GROUND], [644, GROUND]);

const WING_ROOF = shape([470, 192], [486, 140], [590, 140], [610, 192]);
const MAIN_ROOF = shape([134, 170], [164, 92], [462, 92], [496, 170]);
const PORCH = shape([290, 194], [298, 176], [482, 176], [494, 194]);
const GABLE_ROOF = shape([150, 152], [228, 68], [306, 152], [299, 158], [228, 82], [157, 158]);

/** Back to front. */
export const PARTS: Part[] = [
  {
    name: "chimney", at: 0.62, tone: 0.13,
    body: box(404, 62, 24, 60),
    d: box(404, 62, 24, 60) + box(400, 56, 32, 6),
    thin: between(62, 104, 6).map((v) => line([404, v], [428, v])).join(""),
  },
  {
    name: "wing", at: 0.3, tone: 0.15,
    body: box(482, 190, 116, 92),
    d: box(482, 190, 116, 92),
    thin: between(190, GROUND, 12).map((v) => line([482, v], [598, v])).join(""),
  },
  {
    name: "wing roof", at: 0.5, roof: true,
    body: WING_ROOF,
    d: WING_ROOF + line([470, 197], [610, 197], [610, 192]),
    thin: between(488, 588, 11).map((v, i) => line([v, 140], [470 + ((i + 1) * 140) / 12, 192])).join(""),
  },
  {
    name: "garage", at: 0.72, tone: 0.1,
    body: box(498, 214, 84, 68),
    d: box(498, 214, 84, 68) + box(493, 209, 94, 73) + [231, 248, 265].map((v) => line([498, v], [582, v])).join(""),
    thin: [0, 1, 2, 3].flatMap((c) => [234, 251, 268].map((y) => box(502 + c * 20, y, 16, 10))).join(""),
    lit: [502, 522, 542, 562].map((x) => [x, 217, 16, 11]),
  },
  {
    name: "main", at: 0.25, tone: 0.17,
    body: box(150, 168, 332, 114),
    d: box(150, 168, 332, 114),
    thin: between(168, GROUND, 15).map((v) => line([290, v], [482, v])).join(""),
  },
  {
    name: "main roof", at: 0.45, roof: true,
    body: MAIN_ROOF,
    d: MAIN_ROOF + line([134, 176], [496, 176], [496, 170]) + line([134, 170], [134, 176]),
    thin: between(166, 460, 25).map((v, i) => line([v, 92], [134 + ((i + 1) * 362) / 26, 170])).join(""),
  },
  {
    name: "dormer", at: 0.66, tone: 0.17,
    body: shape([340, 150], [340, 116], [362, 98], [384, 116], [384, 150]),
    d: line([340, 150], [340, 116]) + line([384, 116], [384, 150], [340, 150]) + line([332, 121], [362, 96], [392, 121]),
    windows: [pane(351, 120, 22, 24)],
  },
  {
    name: "door", at: 0.74, tone: 0.05,
    body: box(332, 208, 32, 64),
    d: box(332, 208, 32, 64) + box(327, 203, 42, 69) + box(337, 214, 22, 20),
    thin: box(337, 240, 9, 26) + box(350, 240, 9, 26),
    lit: [[337, 214, 22, 20]],
  },
  { name: "front", at: 0.78, windows: [pane(392, 212, 26, 42, 2, 3), pane(432, 212, 26, 42, 2, 3)] },
  {
    name: "porch", at: 0.55, roof: true,
    body: PORCH,
    d:
      PORCH + box(290, 194, 204, 6) + box(290, 272, 200, 10) +
      [306, 376, 424, 476].map((x) => box(x - 3, 200, 6, 72) + box(x - 5, 266, 10, 6)).join(""),
    thin: between(300, 484, 14).map((v) => line([v, 176], [v + (v - 391) * 0.04, 194])).join(""),
  },
  {
    name: "gable", at: 0.35, tone: 0.2,
    body: shape([166, 282], [166, 142], [228, 76], [290, 142], [290, 282]),
    d: line([166, 142], [166, 282], [290, 282], [290, 142]),
    thin: between(166, 290, 15)
      .map((v) => line([v, 142 - ((62 - Math.abs(v - 228)) * 66) / 62 + 4], [v, 274]))
      .join(""),
  },
  { name: "gable roof", at: 0.52, roof: true, body: GABLE_ROOF, d: GABLE_ROOF },
  { name: "gable windows", at: 0.8, windows: [pane(214, 122, 28, 34), pane(190, 200, 76, 54, 3, 3)] },
];
