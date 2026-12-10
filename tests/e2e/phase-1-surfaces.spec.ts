import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOT_DIR =
  process.env.PHASE1_SHOT_DIR ??
  "/home/raiyan/.gemini/antigravity/brain/798c54c8-d09c-45e1-97b2-d47c1999bc15/scratch/phase1-shots";

const ROUTES = [
  { path: "/", slug: "landing", heading: /research discovery and supervision, built for iub cse/i },
  { path: "/signin", slug: "signin", heading: /sign in with your iub google account/i },
  { path: "/student", slug: "student", heading: /welcome back, tahsin/i },
  { path: "/faculty", slug: "faculty", heading: /welcome back, dr\. farhana/i },
  { path: "/staff", slug: "staff", heading: /cse office coordination/i },
] as const;

const VIEWPORTS = [
  { label: "1440", width: 1440, height: 900 },
  { label: "768", width: 768, height: 1024 },
  { label: "390", width: 390, height: 844 },
] as const;

const THEMES = ["light", "dark", "high-contrast"] as const;

const THEME_BUTTON_LABELS: Record<(typeof THEMES)[number], string> = {
  light: "Light",
  dark: "Dark",
  "high-contrast": "High-Contrast",
};

async function setTheme(page: Page, theme: (typeof THEMES)[number]) {
  const themeGroup = page.getByRole("group", { name: /color theme/i });
  await themeGroup
    .getByRole("button", { name: THEME_BUTTON_LABELS[theme], exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  await page.waitForTimeout(150);
}

test.describe("Phase 1 Surfaces: axe-core, responsive overflow & interactive flows", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  for (const route of ROUTES) {
    for (const theme of THEMES) {
      test(`${route.slug} passes axe-core & zero overflow in ${theme} across 1440, 768, 390`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(route.path);
        await expect(
          page.getByRole("heading", { level: 1, name: route.heading })
        ).toBeVisible();
        await setTheme(page, theme);

        for (const vp of VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.waitForTimeout(120);

          const overflow = await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth
          );
          expect(
            overflow,
            `Horizontal overflow on ${route.path} (${theme} @ ${vp.label}px): ${overflow}px`
          ).toBeLessThanOrEqual(1);

          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();

          const blocking = results.violations.filter(
            (v) => v.impact === "serious" || v.impact === "critical"
          );
          expect(
            blocking,
            `axe violations on ${route.path} (${theme} @ ${vp.label}px): ${JSON.stringify(
              blocking.map((b) => ({
                id: b.id,
                impact: b.impact,
                nodes: b.nodes.map((n) => n.html.slice(0, 120)),
              })),
              null,
              2
            )}`
          ).toEqual([]);

          if (
            theme === "light" ||
            (vp.label === "1440" && (route.slug === "landing" || route.slug === "student" || route.slug === "faculty"))
          ) {
            await page.screenshot({
              path: path.join(SHOT_DIR, `${route.slug}-${theme}-${vp.label}.png`),
              fullPage: true,
            });
          }
        }
      });
    }
  }

  test("onboarding & pending-verification pass axe-core across all 3 themes", async ({
    page,
  }) => {
    for (const routePath of ["/onboarding", "/pending-verification"]) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(routePath);
      for (const theme of THEMES) {
        await setTheme(page, theme);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        const blocking = results.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical"
        );
        expect(blocking, `axe violations on ${routePath} (${theme})`).toEqual([]);
      }
    }
  });

  test("interactive flows work end-to-end across Landing, Student, Faculty, Staff, and Demo Mail Inspector", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Landing live app-frame tab switch
    await page.goto("/");
    await page.getByRole("tab", { name: /applicant & proposal queue/i }).click();
    await expect(page.getByText(/exceptional enrolment safeguard/i)).toBeVisible();

    // 2. Sign-in Demo Quick-Login -> Student dashboard
    await page.goto("/signin");
    await page.getByRole("button", { name: /tahsin ahmed/i }).click();
    await page.waitForURL("**/student");
    await expect(page.getByRole("heading", { level: 1, name: /welcome back, tahsin/i })).toBeVisible();

    // 3. Student meeting confirmation + bookmark toggle persist state
    await page.getByRole("button", { name: /review & confirm slot/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /confirm attendance/i }).click();
    await expect(page.getByText(/meeting confirmed/i)).toBeVisible();

    const saveButtons = page.getByRole("button", { name: /^save$/i });
    await saveButtons.first().click();
    await expect(page.getByRole("button", { name: /^saved$/i }).first()).toBeVisible();

    // 4. 1-click DemoToolbar switch to Faculty + toggle availability switch
    const demoToolbar = page.getByRole("complementary", { name: /demo mode toolbar/i });
    await demoToolbar.getByRole("button", { name: /^faculty$/i }).click();
    await page.waitForURL("**/faculty");
    await expect(page.getByRole("heading", { level: 1, name: /dr\. farhana hossain/i })).toBeVisible();

    const proposalsSwitch = page.getByRole("switch", { name: /open to idea proposals/i });
    await expect(proposalsSwitch).toHaveAttribute("aria-checked", "true");
    await proposalsSwitch.click();
    await expect(proposalsSwitch).toHaveAttribute("aria-checked", "false");

    // 5. 1-click switch to Staff -> verify live faculty availability reflected + log faculty reminder -> check Demo Mail Inspector
    await demoToolbar.getByRole("button", { name: /^staff$/i }).click();
    await page.waitForURL("**/staff");
    await expect(page.getByText(/ideas closed/i).first()).toBeVisible();

    await page.getByRole("button", { name: /mark faculty updated/i }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /mark faculty updated/i }).click();
    await expect(page.getByText(/reminder logged/i).first()).toBeVisible();

    // Open Demo Mail Inspector and confirm new reminder email was captured
    await demoToolbar.getByRole("button", { name: /mail inspector/i }).click();
    await expect(page.getByRole("heading", { name: /demo mail inspector/i })).toBeVisible();
    await expect(page.getByText(/awaiting review/i).first()).toBeVisible();
  });
});
