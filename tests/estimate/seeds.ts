import { randomBytes } from "node:crypto";
import type { View } from "../../src/lib/estimate/schema";

const DOOR = `http://127.0.0.1:${process.env.DOOR_PORT ?? 3951}/control`;

/** A partial estimate laid over the ordinary one. */
export interface Changes extends Partial<Omit<View, "snapshot" | "company">> {
  snapshot?: Partial<View["snapshot"]>;
  company?: Partial<View["company"]>;
}

const ORDINARY: View = {
  state: "open",
  version: 1,
  company: {
    name: "Whitfield Carpentry",
    phone: "(512) 555-0190",
    email: "office@example.com",
    address: "40 Quarry Road, Round Rock, TX",
  },
  snapshot: {
    number: "EST-2026-014",
    reads: "en",
    currency: "USD",
    date: "2026-12-28",
    valid_until: "2027-01-27",
    client: { name: "Dana Whitcomb", address: "214 Birch Lane, Round Rock" },
    title: "Kitchen remodel",
    note: "Thanks for having us over. The cabinets take about three weeks to arrive.",
    excluded: ["Appliances", "painting"],
    work: [
      { id: "a", text: "Remove the old cabinets and counters" },
      { id: "b", text: "Install 14 new cabinets" },
      { id: "c", text: "Quartz counters, about 45 sq ft" },
      { id: "d", text: "Tile backsplash" },
      { id: "e", text: "Haul away everything we take out" },
    ],
    per_line: false,
    total: 18400,
    total_with_tax: 18400,
  },
  chat: [],
};

export function estimate(changes: Changes = {}): View {
  return {
    ...ORDINARY,
    ...changes,
    company: { ...ORDINARY.company, ...changes.company },
    snapshot: { ...ORDINARY.snapshot, ...changes.snapshot },
  };
}

export const RUSSIAN: Changes = {
  company: { name: "Мастерская Орлова" },
  snapshot: {
    reads: "ru",
    title: "Ремонт кухни",
    client: { name: "Анна Белова", address: "214 Birch Lane, Round Rock" },
    note: "Спасибо, что пригласили. Шкафы едут около трёх недель.",
    excluded: ["Техника", "покраска"],
    work: [
      { id: "a", text: "Снять старые шкафы и столешницы" },
      { id: "b", text: "Поставить 14 новых шкафов" },
      { id: "c", text: "Кварцевые столешницы, около 4 м²" },
      { id: "d", text: "Плитка на фартук" },
      { id: "e", text: "Вывезти весь мусор" },
    ],
  },
};

export const SPANISH: Changes = {
  company: { name: "Carpintería Robles" },
  snapshot: {
    reads: "es",
    title: "Remodelación de cocina",
    client: { name: "Lucía Herrera", address: "214 Birch Lane, Round Rock" },
    note: "Gracias por recibirnos. Los gabinetes tardan unas tres semanas.",
    excluded: ["Electrodomésticos", "pintura"],
    work: [
      { id: "a", text: "Retirar los gabinetes y cubiertas viejos" },
      { id: "b", text: "Instalar 14 gabinetes nuevos" },
      { id: "c", text: "Cubiertas de cuarzo, unos 4 m²" },
      { id: "d", text: "Azulejo en la pared" },
      { id: "e", text: "Llevarnos todos los escombros" },
    ],
  },
};

/** 60 lines, prices per line, tax, and names as long as the database lets them be. */
export const LONG: Changes = {
  company: { name: "Christopher Montgomery-Featherstonehaugh and Daughters General Contracting LLC" },
  snapshot: {
    title: "Whole house remodel with a second floor addition, new roof, siding, windows, two bathrooms, kitchen and a covered porch",
    client: {
      name: "Alexandrina Wolfeschlegelsteinhausenbergerdorff and Maximilian Featherstonehaugh Jr",
      address: "12045 North Old Fredericksburg Ranch Road, Building 14, Unit 2207, San Marcos, TX 78666",
    },
    per_line: true,
    work: Array.from({ length: 60 }, (_, i) => ({
      id: `l${i}`,
      text:
        i % 7 === 0
          ? `Part ${i + 1}: frame, sheathe, wrap and flash the wall, set the windows, insulate, hang and finish the drywall, then prime it for paint`
          : `Part ${i + 1}: supply and install`,
      price: 151515.15,
    })),
    total: 9090909,
    tax_rate: 8.25,
    tax: 909090.99,
    total_with_tax: 9999999.99,
  },
};

export const SIGNATURE: [number, number][][] = [
  [[20, 90], [32, 60], [48, 34], [58, 40], [50, 78], [44, 104], [60, 88], [78, 70], [90, 74], [86, 92], [104, 84], [120, 70]],
  [[126, 86], [142, 66], [156, 72], [150, 92], [170, 82], [188, 64], [204, 70], [198, 90], [226, 80], [262, 74]],
];

const call = async (path: string, method: string, body?: unknown) => {
  const res = await fetch(`${DOOR}/${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!res.ok) throw new Error(`door ${method}: ${res.status}`);
  return res.json();
};

interface Call {
  do: string;
  request?: string;
  visitor?: string;
  [key: string]: unknown;
}

/** One estimate behind the fake door, and what the boss or bad luck can do to it. */
export async function putEstimate(changes: Changes = {}) {
  const code = randomBytes(32).toString("base64url");
  await call(code, "PUT", estimate(changes));
  const state = (): Promise<{ estimate: View; calls: Call[]; headers: Record<string, string>[]; reports: Call[]; seen: number; held: number }> => call(code, "GET");
  return {
    code,
    path: `/e/${code}`,
    state,
    calls: async (what?: string) => (await state()).calls.filter((c) => !what || c.do === what),
    change: (body: object) => call(code, "PATCH", body),
    /** What happens to the next answers, or with `read` to the next reads. */
    next: (...how: string[]) => call(`${code}/next`, "POST", how),
    nextRead: (...how: string[]) => call(`${code}/next`, "POST", { read: how }),
    /** Until this many calls wait at the door (see "hold"). */
    async waitForHeld(count = 1) {
      for (let i = 0; i < 100; i++) {
        if ((await state()).held >= count) return;
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error("no call is waiting");
    },
    /** Lets all of them go on, or the first so many. */
    release: (count?: number) => call(`${code}/release`, "POST", count),
    /** The boss sends a changed estimate. */
    newVersion: (snapshot: Partial<View["snapshot"]>, was?: View["was"]) =>
      call(code, "PATCH", { state: "open", version: 2, snapshot: estimate({ snapshot: { ...changes.snapshot, ...snapshot } }).snapshot, was, answer: undefined }),
  };
}

export const LONG_LINE = "Frame, sheathe, wrap and flash the wall, set the windows, insulate, hang and finish the drywall, then prime it for paint";

/** A changed estimate: one long new line, one short new one, two lines taken away. */
export const work = (changes: Changes, prices: boolean): Changes => ({
  ...changes,
  was: { new: ["long", "b"], removed: [LONG_LINE, "Paint"], total_with_tax: 12000 },
  snapshot: {
    ...changes.snapshot,
    per_line: prices,
    work: [{ id: "long", text: LONG_LINE }, ...(changes.snapshot?.work ?? [{ id: "b", text: "Install 14 new cabinets" }, { id: "d", text: "Tile" }])].map((l) => ({
      ...l,
      ...(prices ? { price: 1151515.15 } : {}),
    })),
  },
});
