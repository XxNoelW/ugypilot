import { expect, test, type Page } from "@playwright/test";

const pages = ["index.html", "membership.html", "demo.html", "privacy.html", "today-empty.html", "cases-empty.html", "vault-empty.html"];

async function stubApi(page: Page) {
  await page.route("https://ugypilot.knoel99-morcik.workers.dev/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const json = (data: unknown, status = 200) => route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(data),
    });
    const user = {
      id: "guest-1",
      email: "guest-abc@test.local",
      locale: "hu",
      created_at: "2026-12-06T00:00:00.000Z",
      ai_disclosed_at: "2026-12-06T00:00:00.000Z",
    };
    if (route.request().method() === "POST" && path === "/api/auth/guest") {
      return json({ token: "test-token-test-token-test", user, access: "full", test_mode: true });
    }
    if (path === "/api/me") {
      return json({
        user,
        access: "full",
        entitlement: { plan: "max", status: "active", period_end: "2027-12-31T00:00:00.000Z" },
        usage: { analyses: 0, questions: 0, drafts: 0, storage_bytes: 0 },
        caps: { analyses: 150, analysesHard: 300, questions: 600, questionsHard: 1200, drafts: 150, draftsHard: 300 },
        fair_use_draft: true,
        forwarding_enabled: false,
      });
    }
    if (path === "/api/briefing") {
      return json({ date: "2026-12-06", headline: "Ma nincs sürgős teendőd.", urgent: [], soon: [], total: 0, week: [], ai: false, date_by_code: true });
    }
    if (path === "/api/cases") return json({ cases: [], access: "full" });
    if (path === "/api/vault") return json({ documents: [] });
    if (path === "/api/settings") return json({ prefs: {}, passkeys: [], access: "full" });
    return json({ error: "not_found", message_hu: "Nem található.", message_en: "Not found." }, 404);
  });
}

async function openClean(page: Page, path: string) {
  await stubApi(page);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(path);
  await page.waitForTimeout(200);
  expect(errors, errors.join("\n")).toEqual([]);
  return errors;
}

for (const theme of ["light", "dark"]) {
  for (const lang of ["hu", "en"]) {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      test(`shell ${theme} ${lang} ${viewport.width}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await openClean(page, `/index.html?theme=${theme}&lang=${lang}`);
        const hero = page.locator("h1");
        await expect(hero).toBeVisible();
        if (lang === "en") await expect(hero).toContainText("Understand the letter");
        else await expect(hero).toContainText("Értsd meg a levelet");
        await expect(page.locator("[data-price='current']").first()).toHaveText("$30");
        await expect(page.locator(".badge-founding").first()).toBeHidden();
      });
    }
  }
}

test("price query does not switch to founding", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openClean(page, "/membership.html?price=founding");
  await expect(page.locator("[data-price='current']").first()).toHaveText("$30");
  await expect(page.locator(".badge-founding").first()).toBeHidden();
  await expect(page.locator(".was").first()).toBeHidden();
});

test("founding mode is only the config value", async ({ page }) => {
  await page.route("**/config.js", async (route) => {
    const body = await (await route.fetch()).text();
    await route.fulfill({
      contentType: "text/javascript",
      body: body.replace('"mode": "standard"', '"mode": "founding"'),
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await openClean(page, "/membership.html?theme=dark&lang=hu");
  await expect(page.locator("[data-price='current']").first()).toHaveText("$19.99");
  await expect(page.locator(".badge-founding").first()).toBeVisible();
  await expect(page.locator(".badge-founding").first()).toContainText("Alapító ár");
  await expect(page.locator("[data-price='standard']").first()).toHaveText("$30");
  await expect(page.locator(".was").first()).toBeVisible();
});

test("language toggle and theme toggle", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openClean(page, "/index.html");
  await page.getByRole("button", { name: "EN" }).first().click();
  await expect(page.locator("h1")).toContainText("Understand the letter");
  await page.locator("[data-theme-toggle]").first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("public and empty states have no console errors", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of pages) {
    await openClean(page, `/${name}?theme=dark&lang=en`);
  }
});

test("privacy draft stays marked and test mode skips the email form", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openClean(page, "/privacy.html");
  await expect(page.locator("body")).toContainText("Tervezet");
  await expect(page.locator("body")).not.toContainText("checkout");
  await expect(page.locator("body")).not.toContainText("Stripe");
  await expect(page.locator("[data-test-banner]")).toBeVisible();
  await expect(page.locator('a[href="signin.html"]:visible')).toHaveCount(0);
  await openClean(page, "/signin.html?lang=en");
  await page.waitForURL(/today\.html/);
  await expect(page.locator("input[type=email]")).toHaveCount(0);
  await expect(page.locator("[data-test-banner]")).toContainText("Test mode");
});

test("test mode opens the members area without sign-in", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openClean(page, "/today.html");
  await expect(page).toHaveURL(/today\.html/);
  await expect(page.locator("[data-test-banner]")).toBeVisible();
  await expect(page.locator("body")).toContainText("Minden rendben");
  await openClean(page, "/cases.html?theme=dark&lang=en");
  await expect(page).toHaveURL(/cases\.html/);
  await expect(page.locator("input[type=email]")).toHaveCount(0);
});

test("fair-use and privacy copy stay marked as drafts", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openClean(page, "/index.html");
  const fair = await page.evaluate(() => ({
    hu: window.UGYPILOT_STRINGS.hu["me.fair"],
    en: window.UGYPILOT_STRINGS.en["me.fair"],
    privacy: window.UGYPILOT_STRINGS.hu["pv.draft"],
  }));
  expect(fair.hu).toContain("jogi átvizsgálásra vár");
  expect(fair.en).toContain("pending legal review");
  expect(fair.privacy).toContain("Tervezet");
});
