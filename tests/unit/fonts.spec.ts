import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { ESTIMATE_LATIN, SITE_LATIN } from "../../src/fonts/preload";

const PUBLIC = path.join(process.cwd(), "public");
const css = (name: string) => readFileSync(path.join(process.cwd(), "src/fonts", `${name}.css`), "utf8");
const named = (name: string) => [...new Set([...css(name).matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]))];
const inUse = [...new Set(["site", "estimate", "copy"].flatMap(named))];
const files = (readdirSync(path.join(PUBLIC, "fonts"), { recursive: true }) as string[]).filter((f) => f.endsWith(".woff2"));

test("no build asks Google for a font", () => {
  const sources = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.(tsx?|css)$/.test(f));
  const asking = sources.filter((f) => /["']next\/font\/google["']|fonts\.(googleapis|gstatic)\.com/.test(readFileSync(path.join("src", f), "utf8")));
  expect(asking).toEqual([]);
});

test("the CSS names every font file there is, and no other", () => {
  expect(inUse.sort()).toEqual(files.map((f) => `/fonts/${f}`).sort());
});

test("a font file carries its own hash in its name: browsers keep it for a year", () => {
  for (const file of files) {
    const hash = createHash("sha256").update(readFileSync(path.join(PUBLIC, "fonts", file))).digest("hex");
    expect(file).toMatch(new RegExp(`\\.${hash.slice(0, 8)}\\.woff2$`));
  }
});

test("only Latin is preloaded, and only what the page's CSS uses", () => {
  for (const [name, list] of [["site", SITE_LATIN], ["estimate", ESTIMATE_LATIN]] as const) {
    for (const file of list) {
      expect(named(name)).toContain(file);
      expect(file).toMatch(/[/-]latin\.\w{8}\.woff2$/);
    }
  }
});

test("each family has its licence next to it", () => {
  for (const family of readdirSync(path.join(PUBLIC, "fonts"))) {
    const file = path.join(PUBLIC, "fonts", family, "OFL.txt");
    expect(existsSync(file), family).toBe(true);
    expect(readFileSync(file, "utf8")).toContain("SIL OPEN FONT LICENSE Version 1.1");
  }
});
