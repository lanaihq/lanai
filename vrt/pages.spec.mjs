import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = { site: "/apps/site/", calculator: "/apps/florida-calculator/" };
const widths = [375, 768, 1280];
// ponytail: screenshots on two engines only; firefox gets axe and overflow, add shots if a Gecko-only bug ships.
const shoots = (name) => name !== "firefox";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T12:00:00-05:00"));
  // No network beyond the local server: pages must render from the repo alone.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173)/, (r) => r.abort());
});

for (const [name, url] of Object.entries(pages)) {
  test(`${name}: axe WCAG 2.1 AA`, async ({ page }) => {
    await page.goto(url);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });

  test(`${name}: no horizontal scroll at 375px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  for (const scheme of ["light", "dark"])
    for (const width of widths)
      test(`${name}: ${scheme} ${width}px`, async ({ page }, info) => {
        test.skip(!shoots(info.project.name), "screenshots on chromium and webkit");
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(url);
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(`${name}-${scheme}-${width}.png`, { fullPage: true, animations: "disabled" });
      });
}
