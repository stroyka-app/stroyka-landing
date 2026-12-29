import type { Signature } from "./schema";

// A drawn signature: numbers in, numbers out. Paths are made here, from numbers only.

export type Point = [number, number];
export type Stroke = Point[];

/** The door's caps (estimate-page logic.ts), and one below for the bytes of the commas around it. */
export const MAX_STROKES = 60;
export const MAX_POINTS = 3000;
const MAX_BYTES = 40_000;

const round = (n: number) => Math.round(n * 10) / 10;

export function pathOf(stroke: Signature[number]): string {
  if (stroke.length === 0) return "";
  const [x, y] = stroke[0];
  if (stroke.length < 3) {
    const [x2, y2] = stroke[stroke.length - 1];
    return `M${x} ${y} L${x2 + 0.1} ${y2}`;
  }
  return stroke.slice(1, -1).reduce((d, [px, py], i) => {
    const [nx, ny] = stroke[i + 2];
    return `${d} Q${px} ${py} ${round((px + nx) / 2)} ${round((py + ny) / 2)}`;
  }, `M${x} ${y}`);
}

export interface InkShape {
  box: string;
  paths: string[];
}

/** The drawing cut to its own size, or null when there is nothing in it. */
export function inkOf(lines: Signature | undefined): InkShape | null {
  const points = (lines ?? []).flat();
  if (points.length === 0) return null;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs) - 4;
  const y = Math.min(...ys) - 4;
  const box = [x, y, Math.max(...xs) - x + 4, Math.max(...ys) - y + 4].map(round).join(" ");
  return { box, paths: (lines ?? []).filter((l) => l.length > 0).map(pathOf) };
}

const lengthOf = (stroke: Signature[number]) =>
  stroke.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - stroke[i][0], p[1] - stroke[i][1]), 0);

/** A dot or a tick is not a signature. */
export const longEnough = (lines: Signature) => lines.reduce((sum, l) => sum + lengthOf(l), 0) > 60;

const everyOther = (stroke: Stroke): Stroke =>
  stroke.filter((_, i) => i % 2 === 0 || i === stroke.length - 1);

/** The drawing within the door's caps: a very long one loses every other point, never a stroke. */
export function fitSignature(lines: Stroke[]): Stroke[] {
  const drawn = lines.slice(0, MAX_STROKES).map((l) => l.map(([x, y]): Point => [round(x), round(y)]));
  const thin = (all: Stroke[]): Stroke[] =>
    all.flat().length > MAX_POINTS || JSON.stringify(all).length > MAX_BYTES ? thin(all.map(everyOther)) : all;
  return thin(drawn);
}
