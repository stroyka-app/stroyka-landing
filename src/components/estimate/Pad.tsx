"use client";

import { useRef, useState, type PointerEvent } from "react";
import { MAX_STROKES, pathOf, type Point, type Stroke } from "@/lib/estimate/signature";

/** Points of one stroke; the whole drawing is brought within the door's caps when it is sent. */
const STROKE_POINTS = 900;
/** Closer than this to the last point: nothing to see. */
const STEP = 1.5;

interface Props {
  lines: Stroke[];
  onChange: (lines: Stroke[]) => void;
  hint: string;
  bad: boolean;
}

/** Where a finger or a mouse signs. Kept as numbers. The keyboard's way is "Type it instead". */
export function Pad({ lines, onChange, hint, bad }: Props) {
  const drawing = useRef<Stroke | null>(null);
  const [live, setLive] = useState<Stroke | null>(null);

  const show = (stroke: Stroke | null) => {
    drawing.current = stroke;
    setLive(stroke);
  };
  const at = (box: DOMRect, e: { clientX: number; clientY: number }): Point => [
    Number((e.clientX - box.left).toFixed(1)),
    Number((e.clientY - box.top).toFixed(1)),
  ];
  const start = (e: PointerEvent<SVGSVGElement>) => {
    if (drawing.current || lines.length >= MAX_STROKES) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    show([at(e.currentTarget.getBoundingClientRect(), e)]);
  };
  const draw = (e: PointerEvent<SVGSVGElement>) => {
    const stroke = drawing.current;
    if (!stroke) return;
    const box = e.currentTarget.getBoundingClientRect();
    // The points between two frames too, where the browser has them.
    const between = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const points = (between.length > 0 ? between : [e.nativeEvent]).map((p) => at(box, p));
    const longer = points.reduce<Stroke>((all, p) => {
      const last = all[all.length - 1];
      return Math.hypot(p[0] - last[0], p[1] - last[1]) > STEP ? [...all, p] : all;
    }, stroke);
    show(longer.slice(0, STROKE_POINTS));
  };
  const end = () => {
    if (!drawing.current) return;
    onChange([...lines, drawing.current]);
    show(null);
  };

  const all = live ? [...lines, live] : lines;
  return (
    <div className={bad ? "pad bad" : "pad"}>
      <svg onPointerDown={start} onPointerMove={draw} onPointerUp={end} onPointerCancel={end} aria-hidden="true">
        {all.map((stroke, i) => (
          <path key={i} d={pathOf(stroke)} />
        ))}
      </svg>
      {all.length === 0 && <span>{hint}</span>}
    </div>
  );
}
