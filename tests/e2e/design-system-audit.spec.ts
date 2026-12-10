import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const THEMES = ["light", "dark", "high-contrast"] as const;
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
] as const;

test.describe("Design System Audit & AppShell", () => {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      test(`passes axe-core WCAG audit in ${theme} theme at ${vp.name} (${vp.width}x${vp.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/design-system-audit");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

        // Switch theme using the accessible theme switcher control
        // On mobile (< 768px), theme controls live inside the bottom-nav "More" sheet
        if (vp.width < 768) {
          await page
            .getByRole("button", { name: /more navigation and settings/i })
            .click();
          const moreDialog = page.getByRole("dialog", {
            name: /menu & preferences/i,
          });
          await moreDialog
            .getByRole("button", {
              name: new RegExp(`^${theme.replace("-", "[- ]")}$`, "i"),
            })
            .click();
          await page.keyboard.press("Escape");
          await expect(moreDialog).toBeHidden();
        } else {
          const themeBtn = page.getByRole("button", {
            name: new RegExp(`^${theme.replace("-", "[- ]")}$`, "i"),
          });
          await themeBtn.click();
        }
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

        // Verify zero horizontal overflow
        const hasHorizontalOverflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth + 1;
        });
        expect(hasHorizontalOverflow).toBe(false);

        // Run axe-core WCAG 2.1 AA/AAA check
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();

        const seriousOrCritical = results.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        );
        expect(
          seriousOrCritical,
          `Found serious/critical axe violations in ${theme} at ${vp.name}: ${JSON.stringify(
            seriousOrCritical,
            null,
            2
          )}`
        ).toEqual([]);
      });
    }
  }

  test("toggles collapsible desktop sidebar and Cmd/Ctrl+K quick-jump palette", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/design-system-audit");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const toggleBtn = page.getByRole("button", {
      name: /collapse sidebar|expand sidebar/i,
    });
    await expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    // Open quick-jump via keyboard shortcut Control+k
    await page.keyboard.press("Control+k");
    const quickJumpDialog = page.getByRole("dialog", { name: /quick jump/i });
    await expect(quickJumpDialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(quickJumpDialog).toBeHidden();
  });

  test("renders mobile bottom navigation with >= 44px touch targets at 390px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/design-system-audit");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const mobileNav = page.getByRole("navigation", { name: /mobile navigation/i });
    await expect(mobileNav).toBeVisible();

    const items = mobileNav.locator("a, button");
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(3);

    for (let i = 0; i < count; i++) {
      const box = await items.nth(i).boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
  });
});
