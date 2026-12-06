import { test } from "@playwright/test";

const out = "/opt/cursor/artifacts";

test("save UI screenshots", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/index.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/landing-desktop-hu.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/index.html?theme=dark&lang=en");
  await page.screenshot({ path: `${out}/landing-mobile-en-dark.png` });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/membership.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/membership-standard-desktop.png` });

  await page.route("**/config.js", async (route) => {
    const body = await (await route.fetch()).text();
    await route.fulfill({
      contentType: "text/javascript",
      body: body.replace('"mode": "standard"', '"mode": "founding"'),
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/membership.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/membership-founding-mobile.png` });

  await page.unroute("**/config.js");
  await page.route("https://ugypilot.knoel99-morcik.workers.dev/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const user = { id: "guest-1", email: "guest-abc@test.local", locale: "hu", created_at: "2026-12-06T00:00:00.000Z", ai_disclosed_at: "2026-12-06T00:00:00.000Z" };
    const body = path === "/api/auth/guest"
      ? { token: "test-token-test-token-test", user, access: "full", test_mode: true }
      : path === "/api/briefing"
        ? { date: "2026-12-06", headline: "Ma nincs sürgős teendőd.", urgent: [], soon: [], total: 0, week: [], ai: false, date_by_code: true }
        : { user, access: "full", entitlement: { plan: "max", status: "active", period_end: "2027-12-31T00:00:00.000Z" }, usage: { analyses: 0, questions: 0, drafts: 0, storage_bytes: 0 }, caps: { analyses: 150, analysesHard: 300, questions: 600, questionsHard: 1200, drafts: 150, draftsHard: 300 }, fair_use_draft: true, forwarding_enabled: false };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/today.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/test-mode-today-desktop.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/privacy.html?theme=dark&lang=hu");
  await page.screenshot({ path: `${out}/privacy-draft-mobile-dark.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today-empty.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/today-empty-mobile.png` });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/demo-desktop.png` });
  await context.close();
});
