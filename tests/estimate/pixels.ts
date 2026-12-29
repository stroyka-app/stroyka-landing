import type { Browser, Page } from "@playwright/test";

/** What a page shows, as numbers. The page's own policy lets no style in, so a constructed sheet does it. */
async function without(page: Page, css: string, act: () => Promise<Buffer>): Promise<Buffer> {
  await page.evaluate((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    document.adoptedStyleSheets = [sheet];
  }, css);
  const shot = await act();
  await page.evaluate(() => void (document.adoptedStyleSheets = []));
  return shot;
}

export interface Mark {
  what: string;
  color: string;
  /** Text needs 4.5 to 1; an icon, a button or a ring 3 to 1. */
  need: number;
  box: [number, number, number, number];
}

/** Every text and icon in view inside `part`, with its colour. */
const marks = (page: Page, part: string): Promise<Mark[]> =>
  page.evaluate((root) => {
    const found: Mark[] = [];
    interface Mark { what: string; color: string; need: number; box: [number, number, number, number] }
    const add = (el: Element, r: DOMRect, color: string, need: number, out = 0) => {
      const box = [Math.max(0, r.left - out), Math.max(0, r.top - out), Math.min(innerWidth, r.right + out), Math.min(innerHeight, r.bottom + out)] as Mark["box"];
      if (box[2] - box[0] > 2 && box[3] - box[1] > 2) found.push({ what: `${el.getAttribute("class") ?? el.tagName}: ${(el.textContent ?? "").slice(0, 24)}`, color, need, box });
    };
    const walk = document.createTreeWalker(document.querySelector(root)!, NodeFilter.SHOW_TEXT);
    const bar = document.querySelector(".bar")?.getBoundingClientRect();
    /** Kept out of sight until a mouse comes, or there for screen readers only. */
    const hidden = (el: Element | null): boolean => {
      if (!el) return false;
      const { opacity, clipPath } = getComputedStyle(el);
      return opacity === "0" || clipPath.startsWith("inset(50%") || hidden(el.parentElement);
    };
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement!;
      if (!walk.currentNode.nodeValue?.trim() || el.closest(".sr, noscript, svg, textarea, .dg > i") || !el.checkVisibility() || hidden(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      const r = range.getBoundingClientRect();
      // Of a column of digits only the one that shows.
      const roll = el.closest(".roll")?.getBoundingClientRect();
      if (roll && (r.top + r.bottom < 2 * roll.top || r.top + r.bottom > 2 * roll.bottom)) continue;
      // Behind the bar the page fades out: that is not read there.
      if (bar && bar.height && !el.closest(".bar") && r.bottom > bar.top - 14) continue;
      add(el, r, getComputedStyle(el).color, 4.5);
    }
    for (const icon of document.querySelectorAll(`${root} .ic`)) {
      const r = icon.getBoundingClientRect();
      if (!icon.closest(":disabled") && icon.checkVisibility() && !hidden(icon) && !(bar && bar.height && r.bottom > bar.top - 14)) add(icon.parentElement!, r, getComputedStyle(icon).color, 3);
    }
    for (const line of document.querySelectorAll(`${root} .ink path`)) add(line, line.getBoundingClientRect(), getComputedStyle(line).stroke, 4.5);
    return found;
  }, part);

/** The lowest contrast of each mark against every point behind it. */
export async function contrasts(page: Page, browser: Browser, part = ".page"): Promise<{ what: string; ratio: number; need: number }[]> {
  const list = await marks(page, part);
  const shot = await without(page, ".page * { color: transparent !important } .page .ic, .page .ink, .page .house { opacity: 0 !important }", () => page.screenshot({ scale: "css", caret: "initial" }));
  const desk = await browser.newPage();
  const ratios = await desk.evaluate(
    async ({ list, src }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const g = canvas.getContext("2d")!;
      g.drawImage(image, 0, 0);
      const light = (r: number, gr: number, b: number) =>
        [r, gr, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      return list.map(({ what, color, need, box: [l, t, r, b] }) => {
        const [cr, cg, cb] = color.match(/[\d.]+/g)!.map(Number);
        const own = light(cr, cg, cb);
        const { data } = g.getImageData(Math.floor(l), Math.floor(t), Math.ceil(r - l), Math.ceil(b - t));
        let ratio = 21;
        for (let i = 0; i < data.length; i += 4) {
          const behind = light(data[i], data[i + 1], data[i + 2]);
          ratio = Math.min(ratio, (Math.max(own, behind) + 0.05) / (Math.min(own, behind) + 0.05));
        }
        return { what, need, ratio: Math.round(ratio * 100) / 100 };
      });
    },
    { list, src: `data:image/png;base64,${shot.toString("base64")}` },
  );
  await desk.close();
  return ratios;
}

/** The largest step between two neighbouring points of the bare background, 0 to 255. Without the outermost line of points,
 *  which Chromium draws a little off in a very wide window. */
export async function largestStep(page: Page, browser: Browser): Promise<number> {
  const shot = await without(page, ".page * { visibility: hidden !important } .page > .hero { visibility: visible !important }", () => page.screenshot({ scale: "css", caret: "initial" }));
  const desk = await browser.newPage();
  const step = await desk.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const g = canvas.getContext("2d")!;
    g.drawImage(image, 0, 0);
    const { data, width, height } = g.getImageData(0, 0, image.width, image.height);
    let most = 0;
    for (let y = 2; y < height - 1; y += 1) {
      for (let x = 2; x < width - 1; x += 1) {
        const i = (y * width + x) * 4;
        for (const j of [i - 4, i - width * 4]) for (let c = 0; c < 3; c += 1) most = Math.max(most, Math.abs(data[i + c] - data[j + c]));
      }
    }
    return most;
  }, `data:image/png;base64,${shot.toString("base64")}`);
  await desk.close();
  return step;
}
