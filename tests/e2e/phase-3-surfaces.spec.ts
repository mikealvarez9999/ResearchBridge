import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOT_DIR =
  process.env.PHASE3_SHOT_DIR ??
  "/home/raiyan/.gemini/antigravity/brain/0828b9c8-e445-4633-8ab5-214b18b7fe46/scratch/phase3-shots";

type DemoRole = "Student" | "Faculty" | "Staff";

const ROUTES: ReadonlyArray<{
  path: string;
  slug: string;
  role: DemoRole;
  heading: RegExp;
}> = [
  {
    path: "/faculty/postings",
    slug: "faculty-postings",
    role: "Faculty",
    heading: /my research postings/i,
  },
  {
    path: "/faculty/postings/new",
    slug: "faculty-postings-new",
    role: "Faculty",
    heading: /create research posting/i,
  },
  {
    path: "/faculty/postings/post-retinal-screening/edit",
    slug: "faculty-postings-edit",
    role: "Faculty",
    heading: /edit research posting/i,
  },
  {
    path: "/faculty/applicants",
    slug: "faculty-applicants",
    role: "Faculty",
    heading: /^applicants$/i,
  },
  {
    path: "/faculty/applicants/app-tahsin-retinal",
    slug: "faculty-applicant-detail",
    role: "Faculty",
    heading: /tahsin ahmed/i,
  },
  {
    path: "/faculty/proposals",
    slug: "faculty-proposals",
    role: "Faculty",
    heading: /student proposals/i,
  },
  {
    path: "/faculty/proposals/prop-raisa-ultrasound/schedule",
    slug: "faculty-proposal-schedule",
    role: "Faculty",
    heading: /ultrasound/i,
  },
  {
    path: "/faculty/students",
    slug: "faculty-students",
    role: "Faculty",
    heading: /active research students/i,
  },
  {
    path: "/faculty/channels",
    slug: "faculty-channels",
    role: "Faculty",
    heading: /communication channels/i,
  },
  {
    path: "/staff/post-for-faculty",
    slug: "staff-post-for-faculty",
    role: "Staff",
    heading: /post research opportunity for a faculty member/i,
  },
  {
    path: "/staff/postings",
    slug: "staff-postings",
    role: "Staff",
    heading: /department postings/i,
  },
  {
    path: "/staff/applicants",
    slug: "staff-applicants",
    role: "Staff",
    heading: /waiting-age overview/i,
  },
  {
    path: "/student/channels",
    slug: "student-channels",
    role: "Student",
    heading: /communication channels/i,
  },
  {
    path: "/channels/chan-retinal-screening",
    slug: "channel-thread",
    role: "Student",
    heading: /lightweight diabetic retinopathy screening/i,
  },
  {
    path: "/notifications",
    slug: "notifications-center",
    role: "Student",
    heading: /notifications center/i,
  },
];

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

async function switchDemoRole(page: Page, role: DemoRole) {
  if (role === "Student") return;
  const demoToolbar = page.getByRole("complementary", { name: /demo mode toolbar/i });
  await demoToolbar.getByRole("button", { name: new RegExp(`^${role}$`, "i") }).click();
  await page.waitForURL(new RegExp(`/${role.toLowerCase()}`), { timeout: 5000 });
}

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

test.describe("Phase 3 Faculty, Staff, Channels & Notifications: axe-core, responsive overflow & flows", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  for (const route of ROUTES) {
    for (const theme of THEMES) {
      test(`${route.slug} passes axe-core & zero overflow in ${theme} across 1440, 768, 390`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("/student");
        await switchDemoRole(page, route.role);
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

  test("Phase 3 interactive smoke: channel message send + notifications mark read", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/channels/chan-retinal-screening");
    await expect(
      page.getByRole("heading", { level: 1, name: /lightweight diabetic retinopathy screening/i })
    ).toBeVisible();

    const messageBox = page.getByLabel(/new message/i);
    await messageBox.fill("Shared the updated dataset split notes for Friday review.");
    await page.getByRole("button", { name: /send message/i }).click();
    await expect(
      page.getByText(/shared the updated dataset split notes for friday review/i)
    ).toBeVisible();

    await page.goto("/notifications");
    await expect(
      page.getByRole("heading", { level: 1, name: /notifications center/i })
    ).toBeVisible();
    await page.getByRole("button", { name: /mark all read/i }).click();
    await expect(page.getByText(/0 unread/i).first()).toBeVisible();
  });
});
