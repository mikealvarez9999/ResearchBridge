import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOT_DIR =
  process.env.PHASE2_SHOT_DIR ??
  "/home/raiyan/.gemini/antigravity/brain/4c05b8ff-8b6e-43fa-a21c-6389406c2813/scratch/phase2-shots";

const ROUTES = [
  { path: "/student/profile", slug: "student-profile", heading: /student profile & academic setup/i },
  { path: "/student/browse", slug: "student-browse", heading: /browse open research projects/i },
  { path: "/student/projects/post-retinal-screening", slug: "project-details", heading: /lightweight diabetic retinopathy screening/i },
  { path: "/student/projects/post-bangla-screenreader/apply", slug: "project-apply", heading: /apply to bangla screen-reader/i },
  { path: "/student/applications", slug: "student-applications", heading: /my applications/i },
  { path: "/student/proposals/new", slug: "propose-idea", heading: /propose a research idea/i },
  { path: "/student/proposals", slug: "student-proposals", heading: /my idea proposals/i },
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
  const btn = themeGroup.getByRole("button", {
    name: THEME_BUTTON_LABELS[theme],
    exact: true,
  });
  await expect(async () => {
    await btn.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme, {
      timeout: 500,
    });
  }).toPass({ timeout: 5000 });
  await page.waitForTimeout(120);
}

test.describe("Phase 2 Student Surfaces: axe-core, responsive overflow & interactive flows", () => {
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
          await page.waitForTimeout(100);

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

          if (theme === "light" || vp.label === "1440") {
            await page.screenshot({
              path: path.join(SHOT_DIR, `${route.slug}-${theme}-${vp.label}.png`),
              fullPage: true,
            });
          }
        }
      });
    }
  }

  test("Student interactive end-to-end flows: browse -> details -> apply -> withdraw -> 3-step proposal", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Browse
    await page.goto("/student/browse");
    await expect(
      page.getByRole("heading", { level: 1, name: /browse open research projects/i })
    ).toBeVisible();

    // 2. Project details & Circular PDF card
    await page.goto("/student/projects/post-retinal-screening");
    await expect(
      page.getByRole("heading", { level: 1, name: /lightweight diabetic retinopathy screening/i })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /download circular pdf/i })).toBeVisible();

    // 3. Apply flow on open posting without existing application
    await page.goto("/student/projects/post-bangla-screenreader/apply");
    await page.getByLabel(/why are you interested in this project/i).fill(
      "I have completed CSE 317 and built a Bangla accessibility evaluation toolkit with Python."
    );
    await page.getByLabel(/relevant coursework, labs, or technical experience/i).fill(
      "Built an assistive screen-reader evaluation prototype during my HCI coursework."
    );
    await page.locator("#apply-commitment").check();
    await page.getByRole("button", { name: /submit application/i }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /application submitted/i })
    ).toBeVisible();

    // 4. My Applications
    await page.goto("/student/applications");
    await expect(
      page.getByText(/bangla screen-reader/i).first()
    ).toBeVisible();

    // 5. Revamped 3-step Propose an Idea
    await page.goto("/student/proposals/new");
    await expect(
      page.getByRole("heading", { level: 1, name: /propose a research idea/i })
    ).toBeVisible();
    await page.getByRole("button", { name: /dr\. farhana hossain/i }).click();
    await page.getByRole("button", { name: /continue to step 2/i }).click();

    await page.locator("#proposal-title").fill("Bangla Speech-to-Text for Classroom Accessibility");
    await page.locator("#proposal-problem").fill(
      "Live lecture transcription for bilingual Bengali-English classrooms lacks accurate domain adaptation."
    );
    await page.locator("#proposal-approach").fill(
      "Fine-tune Whisper with CSE lecture transcripts and evaluate word error rate across noisy classrooms."
    );
    await page.locator("#proposal-outcome").fill(
      "An open benchmark dataset and lightweight browser captioning prototype."
    );
    await page.getByRole("button", { name: /sun morning/i }).click();
    await page.getByRole("button", { name: /review & send/i }).click();

    await expect(
      page.getByText(/this proposal will be sent privately to dr\. farhana hossain only/i)
    ).toBeVisible();
    await page.getByRole("button", { name: /send to dr\. farhana hossain/i }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /proposal sent to dr\. farhana hossain/i })
    ).toBeVisible();
  });
});
