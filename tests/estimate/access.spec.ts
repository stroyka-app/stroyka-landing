import { approveButton, approved, dialog, expect, open, test } from "./page";
import { putEstimate, RUSSIAN } from "./seeds";

// Brief: 11 keyboard and screen reader, 12 less motion and no scripts, 13 missing parts, 14 links.

test("by keyboard alone: focus stays in the panel, Esc returns it, a typed signature approves", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await approveButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toHaveAccessibleName("Sign to approve $18,400");
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press(i % 5 === 4 ? "Shift+Tab" : "Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(approveButton(page)).toBeFocused();

  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Type it instead" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".pad.typed")).toHaveText("Dana Whitcomb");
  await page.getByLabel("Full name").focus();
  await page.keyboard.press("Enter");
  await expect(approved(page).first()).toBeVisible();
  expect((await e.calls("approve"))[0]).not.toHaveProperty("signature");
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator(".deed .script")).toHaveText("Dana Whitcomb");
});

test("a tap on the shade closes the panel and what was typed stays", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await approveButton(page).click();
  await page.getByLabel("Full name").fill("Dana M. Whitcomb");
  await page.mouse.click(190, 20);
  await expect(dialog(page)).toHaveCount(0);
  await approveButton(page).click();
  await expect(page.getByLabel("Full name")).toHaveValue("Dana M. Whitcomb");
});

test("everything has a name, and the title and the price are read once, whole", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Kitchen remodel");
  const tree = await page.locator("body").ariaSnapshot();
  expect(tree.match(/Kitchen remodel/g)).toHaveLength(1);
  expect(tree).toContain("$18,400");
  expect(tree).not.toMatch(/0 1 2 3/);
  for (const role of ["button", "link", "textbox"] as const) {
    for (const one of await page.getByRole(role).all()) await expect(one).toHaveAccessibleName(/\S/);
  }
  await expect(page.getByRole("link", { name: "Call Whitfield Carpentry" })).toHaveAttribute("href", "tel:5125550190");
});

test("less motion: everything stands at once, and approving goes straight there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const e = await putEstimate();
  await page.goto(e.path);
  const still = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".mv")].filter((el) => {
        const s = getComputedStyle(el);
        const end = el.style.getPropertyValue("--o") || "1";
        return Math.abs(Number(s.opacity) - Number(end)) > 0.01 || s.transform !== "none" || s.strokeDasharray !== "none";
      }).length,
    );
  expect(await still()).toBe(0);
  await expect(page.locator(".dg i").first()).toBeVisible();
  await expect(page.locator(".dg b").first()).toBeHidden();
  await expect(page.locator("html[data-live]")).toHaveCount(1);
  await approveButton(page).click();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await approveButton(page).click();
  await expect(approved(page)).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0);
  await expect(approved(page)).toBeFocused();
  expect(await still()).toBe(0);
});

test.describe("scripts switched off", () => {
  test.use({ javaScriptEnabled: false });
  test("the estimate can be read, and it says whom to call", async ({ page }) => {
    const e = await putEstimate({ snapshot: { per_line: false } });
    await page.goto(e.path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".card")).toHaveCSS("opacity", "1");
    await expect(page.locator(".price .dg i").first()).toBeVisible();
    const call = page.locator(".card noscript p");
    await expect(call).toBeVisible();
    await expect(call).toHaveText(/\(512\) 555-0190/, { useInnerText: true });
    await expect(page.locator(".work li")).toHaveCount(5);
    await expect(page.locator(".steps li").first()).toHaveCSS("opacity", "1");
    for (const gone of [".bar", ".act", ".write", "footer button"]) await expect(page.locator(gone).first()).toBeHidden();
    await page.waitForTimeout(2500);
    expect(await e.calls("seen")).toHaveLength(0);
  });
  test("nobody to call: it says to answer the person who sent the link", async ({ page }) => {
    const e = await putEstimate({ company: { phone: undefined, email: undefined } });
    await page.goto(e.path);
    await expect(page.locator(".card noscript p")).toHaveText(/answer the person who sent you this link/, { useInnerText: true });
  });
  test("a page that could not load can still be tried again", async ({ page }) => {
    const e = await putEstimate();
    await e.nextRead("down");
    await page.goto(e.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The estimate didn’t load");
    await page.getByRole("link", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Kitchen remodel");
  });
});

test("no phone, address, note, messages or date: those parts are not there", async ({ page }) => {
  const e = await putEstimate({
    company: { phone: undefined, email: undefined, address: undefined },
    snapshot: { client: {}, note: undefined, excluded: [], valid_until: undefined },
  });
  await open(page, e.path);
  for (const gone of [".call", "dl div", ".when", ".out", ".talk"]) await expect(page.locator(gone), gone).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/undefined|null|Invalid|\{\w\}/);
  await page.goto(`${e.path}/copy`);
  await expect(page.locator("body")).not.toContainText(/undefined|null|Invalid|\{\w\}/);
});

test("what a boss or a client typed is text: no link, no markup", async ({ page }) => {
  const evil = 'See https://evil.example/pay <img src=x onerror="alert(1)"> <a href="https://evil.example">here</a>';
  const e = await putEstimate({
    company: { name: `Hale ${evil}`, address: evil },
    snapshot: { title: evil, note: evil, excluded: [evil], client: { name: evil, address: evil }, work: [{ id: "a", text: evil }] },
    chat: [{ from: "client", text: evil, at: "2026-12-28T10:00:00Z" }],
  });
  for (const path of [e.path, `${e.path}/copy`]) {
    await page.goto(path);
    await expect(page.locator("body")).toContainText('<a href="https://evil.example">here</a>');
    // Ours: the call button, phone and email in the footer, and our two pages.
    const links = await page.locator("a").evaluateAll((all) => all.map((a) => a.getAttribute("href")));
    expect(links.filter((to) => !/^(tel:[\d+,]+|mailto:office@example\.com|\/privacy|\/terms)$/.test(to ?? ""))).toEqual([]);
    await expect(page.locator("img, iframe")).toHaveCount(0);
  }
});

test("report a problem: to us, with a checked address", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: "Report a problem" }).click();
  const button = dialog(page).locator(".go");
  await expect(button).toBeDisabled();
  await page.getByRole("radio").first().check();
  await dialog(page).getByRole("textbox").last().fill("dana@");
  await button.click();
  await expect(dialog(page).getByRole("alert")).not.toBeEmpty();
  expect((await e.state()).reports).toHaveLength(0);
  await dialog(page).getByRole("textbox").last().fill("dana@example.com");
  await button.click();
  await expect(dialog(page).getByRole("status")).toBeVisible();
  expect((await e.state()).reports[0]).toMatchObject({ reason: "unknown_company", email: "dana@example.com" });
});

test("the copy: a sheet of its own with the signature, in the estimate's language", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => void (document.documentElement.dataset.printed = "yes");
  });
  const e = await putEstimate({
    ...RUSSIAN,
    state: "approved",
    answer: { kind: "approved", name: "Анна Белова", at: "2026-12-28T10:00:00Z", by_phone: false, signature: [[[1, 1], [40, 9], [90, 30]]] },
  });
  await page.goto(`${e.path}/copy`);
  await expect(page).toHaveTitle("EST-2026-014 Мастерская Орлова");
  await expect(page.locator(".band")).toContainText("18 400,00 $");
  await expect(page.locator(".drawn path")).toHaveCount(1);
  await expect(page.locator("html[data-printed=yes]")).toHaveCount(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print")).toBeHidden();
  await e.change({ gone: true });
  await page.goto(`${e.path}/copy`);
  await expect(page).toHaveURL(new RegExp(`${e.code}$`));
});

test("text that turns round stays by itself: nothing beside it moves, nothing is taken out", async ({ page }) => {
  const turned = "Hale \u202Eylno 5$";
  const e = await putEstimate({
    company: { name: turned },
    snapshot: { client: { name: turned, address: turned }, excluded: [turned, "painting"], work: [{ id: "a", text: turned }] },
    chat: [{ from: "client", text: "When?", line: turned, at: "2026-12-28T10:00:00Z" }],
  });
  for (const path of [e.path, `${e.path}/copy`]) {
    await page.goto(path);
    await expect(page.locator("body")).toContainText(turned);
    // Every text node with it stands alone in an element of its own direction.
    const loose = await page.evaluate((typed) => {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found: string[] = [];
      while (walk.nextNode()) {
        const node = walk.currentNode;
        const here = node.parentElement!;
        if (!node.textContent!.includes(typed) || here.closest("script, style, noscript")) continue;
        const kind = getComputedStyle(here);
        if (kind.unicodeBidi !== "isolate" && here.textContent !== typed) found.push(here.outerHTML.slice(0, 120));
      }
      return found;
    }, turned);
    expect(loose).toEqual([]);
  }
  await page.goto(e.path);
  await expect(page).toHaveTitle(`\u2068${turned}\u2069`);
});
