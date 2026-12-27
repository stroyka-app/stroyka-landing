import { test, expect } from "@playwright/test";

// ── Existing tests ────────────────────────────────────────────────────────────

test("locale routing serves all three locales", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("/es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});

test("language switcher navigates and preserves path", async ({ page }) => {
  await page.goto("/get-started");
  // Open the navbar popover, then pick Spanish.
  await page.getByRole("button", { name: "Change language" }).first().click();
  await page.getByRole("menuitemradio", { name: "Español" }).click();
  await expect(page).toHaveURL(/\/es\/get-started/);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

// ── New: translated hero CTA visible per locale ───────────────────────────────

const HERO_CTA = {
  en: { path: "/", text: "Start free" },
  es: { path: "/es", text: "Empieza gratis" },
  ru: { path: "/ru", text: "Начать бесплатно" },
};

for (const [loc, { path, text }] of Object.entries(HERO_CTA)) {
  test(`${loc}: renders translated hero CTA`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText(text).first()).toBeVisible();
  });
}

// ── New: hreflang alternates on all three homepages ──────────────────────────

for (const [loc, { path }] of Object.entries(HERO_CTA)) {
  test(`${loc}: has all hreflang alternates`, async ({ page }) => {
    await page.goto(path);
    for (const lang of ["en", "es", "ru", "x-default"]) {
      await expect(
        page.locator(`link[hreflang="${lang}"]`),
      ).toHaveCount(1);
    }
  });
}

// ── The legal pages are translated (since 2026-11-24) ────────────────────────

test("legal /es/privacy is in Spanish, with no english-only notice", async ({ page }) => {
  await page.goto("/es/privacy");
  await expect(page.getByText("Eliminar una empresa.", { exact: false }).first()).toBeAttached();
  await expect(page.getByText("Disponible en inglés")).toHaveCount(0);
});

// ── Regression: navbar stays transparent over the hero on EVERY locale home ───
// (locale home is "/", "/es", "/ru" — usePathname must be locale-aware so the
//  hero-transparent treatment isn't lost on /es and /ru.)

for (const path of ["/", "/es", "/ru"]) {
  test(`navbar transparent over hero at ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => window.scrollTo(0, 0));
    // The glass lives on the nav's absolute backdrop layer, not the fixed
    // <nav> itself (iOS 26 samples fixed elements' background into the
    // toolbar tint — see Navbar.tsx), so that layer is what must be clear.
    const glass = page.locator("nav").first().locator(":scope > div.absolute.inset-0");
    await expect(glass).toHaveClass(/bg-transparent/);
  });
}
