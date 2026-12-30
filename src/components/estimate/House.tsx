"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { GROUND, GROUND_LINE, GUIDES, PARTS } from "./houseParts";
import { Lamps, type Pane } from "./Lamps";
import { ends } from "./motion";

/** The glass of every part, and where somebody is at home: the big window and the door. */
const GLASS = new Map<string, readonly Pane[]>(
  PARTS.map((part) => [part.name, [...(part.windows ?? []).map((p) => [p.x, p.y, p.w, p.h] as const), ...(part.name === "door" ? (part.lit ?? []) : [])]]),
);
const AT_HOME = new Set(["gable windows", "door"]);

const DRAW: [number, number, number, number] = [0.65, 0, 0.25, 1];

/**
 * The house in the header. It draws itself once while the client reads. `built`: walls and roofs
 * filled, windows lit; with `play` that happens before his eyes, without it the house just stands.
 * `dark`: nobody is at home, and no window lights up under the mouse.
 */
export function House({ built = false, play = false, dark = false }: { built?: boolean; play?: boolean; dark?: boolean }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const light = `url(#l${id})`;
  const glow = `url(#g${id})`;

  /** A line that draws itself, starting at `at`. */
  const line = (at: number, width: number, opacity: number) => ({
    className: "mv",
    style: ends(opacity),
    fill: "none",
    stroke: "var(--pencil)",
    strokeWidth: width,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    initial: built ? (false as const) : { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity },
    transition: {
      pathLength: { duration: 1.5, delay: 0.3 + at * 1.7, ease: DRAW },
      opacity: { duration: 0.2, delay: 0.3 + at * 1.7 },
    },
  });
  /** A surface or a light that appears when the house is built. */
  const fill = (opacity: number, delay: number, duration = 0.7) => ({
    className: "mv",
    style: ends(built ? opacity : 0),
    initial: { opacity: built && !play ? opacity : 0 },
    animate: { opacity: built ? opacity : 0 },
    transition: { duration, delay },
  });

  return (
    <div className="lot">
      <svg className="house" viewBox="84 40 560 252" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <defs>
          <linearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFE2A0" />
            <stop offset="1" stopColor="#E9AE4E" />
          </linearGradient>
          <radialGradient id={`g${id}`}>
            <stop offset="0" stopColor="#F2BE63" stopOpacity=".5" />
            <stop offset="1" stopColor="#F2BE63" stopOpacity="0" />
          </radialGradient>
        </defs>
        <motion.g
          className="mv"
          style={ends(built ? 0 : 1)}
          initial={{ opacity: built && !play ? 0 : 1 }}
          animate={{ opacity: built ? 0 : 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
        >
          {GUIDES.map((d, i) => (
            <motion.path key={i} d={d} {...line(i * 0.05, 0.5, 0.26)} />
          ))}
        </motion.g>
        {PARTS.map((part, i) => (
          <g key={part.name}>
            {part.body && <path d={part.body} fill="var(--sky)" />}
            {part.body && (
              <motion.path
                d={part.body}
                fill={part.roof ? "#0A1C15" : "#DCE6DC"}
                {...fill(part.roof ? 0.72 : (part.tone ?? 0) * 1.7, 0.4 + i * 0.04)}
              />
            )}
            {part.thin && <motion.path d={part.thin} {...line(part.at + 0.25, 0.5, 0.3)} />}
            {part.lit?.map(([x, y, w, h], j) => (
              <motion.rect key={j} x={x} y={y} width={w} height={h} fill={light} {...fill(0.95, 1.1 + j * 0.04, 0.3)} />
            ))}
            {part.windows?.map((w, j) => (
              <g key={j}>
                <motion.ellipse
                  cx={w.x + w.w / 2}
                  cy={w.y + w.h / 2}
                  rx={w.w * 1.15}
                  ry={w.h * 1.05}
                  fill={glow}
                  {...fill(1, 1.15 + i * 0.06 + j * 0.12, 0.5)}
                />
                <rect x={w.x - 3} y={w.y - 3} width={w.w + 6} height={w.h + 6} fill="var(--sky)" />
                <motion.rect
                  x={w.x}
                  y={w.y}
                  width={w.w}
                  height={w.h}
                  fill={light}
                  {...fill(1, 1.1 + i * 0.06 + j * 0.12, 0.3)}
                />
              </g>
            ))}
            {!built && !dark && !!GLASS.get(part.name)?.length && (
              <Lamps panes={GLASS.get(part.name)!} light={light} glow={glow} home={AT_HOME.has(part.name)} />
            )}
            {part.windows?.map((w, j) => (
              <motion.path key={j} d={w.d} {...line(part.at, 0.9, 0.9)} />
            ))}
            {part.d && <motion.path d={part.d} {...line(part.at, 1.15, 0.92)} />}
          </g>
        ))}
        <motion.ellipse cx="370" cy={GROUND + 1} rx="250" ry="9" fill={glow} {...fill(0.8, 1.9, 0.9)} />
        <motion.path d={GROUND_LINE} {...line(0, 1.6, 1)} />
      </svg>
    </div>
  );
}
