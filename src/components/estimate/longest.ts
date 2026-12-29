import type { CSSProperties } from "react";

// How wide the letters of a title are at most, in parts of its letter size. Measured for Roboto Flex as
// base.css sets it, at 24 to 78 px in Chromium and WebKit.
const SMALL = 0.56;
const WIDTHS: [RegExp, number][] = [
  // Marks over a letter, and what joins emoji.
  [/[\p{M}\u200d]/u, 0],
  [/[fijlrtíіїIÍІЇ.,:;!|/()'’"]/u, 0.35],
  // Chinese, Japanese, Korean, full-width letters, signs and emoji.
  [/[\u1100-\u11ff\u2100-\u{10ffff}©®‼⁉]/u, 1.05],
  [/[mwшщюæœMWМЖФШЩЫЮÆŒǄ\p{Lt}%@—]/u, 1],
  [/[\p{Lu}ыжмф#&]/u, 0.75],
];
const widthOf = (letter: string) => WIDTHS.find(([letters]) => letters.test(letter))?.[1] ?? SMALL;

/** A plain word counts by its number of letters; capitals and other wide ones count for more. */
function room(word: string): number {
  const letters = [...word];
  return Math.max(letters.length * SMALL, letters.reduce((sum, letter) => sum + widthOf(letter), 0));
}

/** The longest word sets the size of a title (css/base.css). A line may end after a hyphen. */
export const longest = (title: string) =>
  ({ "--w": Math.max(4 * SMALL, ...title.split(/[\s-]+/).map(room)).toFixed(2) }) as CSSProperties;
