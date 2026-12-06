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
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/signin.html?theme=light&lang=hu");
  await page.screenshot({ path: `${out}/signin-desktop.png` });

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
