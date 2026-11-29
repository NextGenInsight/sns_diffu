import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

for (const [kind, width, height] of [
  ["mobile", 390, 844],
  ["desktop", 1440, 900],
] as const) {
  test(
    kind + " primary screens and persisted profile settings",
    async ({ page, browser }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const origin = "http://127.0.0.1:4327";
      const api = async (action: string, data = {}) => {
        const response = await page.request.post("/api/v1/" + action, {
          headers: { Origin: origin },
          data,
        });
        expect(response.ok()).toBe(true);
        return response.json();
      };
      await page.setViewportSize({ width, height });
      await api("demo", {
        adult: true,
        nickname: "보라",
        avatar: "✿",
        age: "30",
        type: "INFP",
        lang: "ko",
        interests: ["life"],
      });
      await api("journal", {
        body: "퇴근길에 걷다 보니 마음이 한결 가벼워졌다.",
        emotion: "☀",
      });
      await api("person", {
        alias: "산책 친구",
        relation: "friend",
        type: "ENTJ",
        avatar: "☀",
      });
      await api("daily", { mood: 2, energy: 1, social: 1 });
      await api("post", {
        body: "친구가 힘든 하루를 보냈다고 해서 오늘은 이야기를 먼저 들어 봤어요.",
        topic: "life",
      });
      const shot = async (name: string) => {
        await expect(
          page.locator(
            'main [role="alert"]:visible, dialog [role="alert"]:visible',
          ),
        ).toHaveCount(0);
        expect(errors).toEqual([]);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (process.env.ALPHA_SCREENSHOT_DIR) {
          const dir = join(process.env.ALPHA_SCREENSHOT_DIR, kind);
          await mkdir(dir, { recursive: true });
          await page.screenshot({
            path: join(dir, name + ".png"),
            animations: "disabled",
          });
        }
      };
      const nav = page.locator(kind === "mobile" ? ".mobileNav" : "header nav");
      await page.goto("/");
      await expect(page.getByText("로컬 데모", { exact: true })).toBeVisible();
      await expect(page.locator(".homeFeed .socialPost").first()).toBeVisible();
      await shot("01-today");
      await page.getByRole("button", { name: /가볍게 시작하기/ }).click();
      await expect(page.locator("dialog .choices button")).toHaveCount(2);
      await shot("02-assessment");
      await page.locator("dialog .modalTop button").click();
      await page.locator(".pollcard").first().click();
      await page.locator("dialog .choices button").first().click();
      await expect(page.locator("dialog")).toContainText("나의 실제 선택");
      await shot("03-vote");
      await page.locator("dialog .modalTop button").click();
      await nav.getByRole("button", { name: "피드", exact: true }).click();
      await expect(
        page.getByText(/친구가 힘든 하루를 보냈다고 해서 오늘은/).first(),
      ).toBeVisible();
      await shot("04-feed");
      await nav.getByRole("button", { name: "기록", exact: true }).click();
      await expect(
        page.getByText("퇴근길에 걷다 보니 마음이 한결 가벼워졌다."),
      ).toBeVisible();
      await shot("05-journal");
      await nav.getByRole("button", { name: "AI", exact: true }).click();
      await page.locator("textarea").fill("오늘은 기분이 후련해요.");
      await page.getByRole("button", { name: "의견 듣기" }).click();
      await expect(
        page.getByRole("button", { name: "오늘 상태로 반영" }),
      ).toBeVisible();
      await shot("06-ai");
      await nav.getByRole("button", { name: "My profile", exact: true }).click();
      await expect(page.getByText(/산책 친구/).first()).toBeVisible();
      await shot("07-profile");
      await page.getByRole("button", { name: "추가", exact: true }).click();
      await expect(page.locator("dialog input[name=alias]")).toBeVisible();
      await shot("08-people");
      await page.locator("dialog .modalTop button").click();
      await page.getByLabel("피드에 연령대 표시").check();
      await expect
        .poll(async () => (await api("home")).user.public_age)
        .toBe(true);
      await page.getByLabel("Language").selectOption("en");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await page.getByLabel("Appearance").selectOption("dark");
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      // Transfer only the session cookie. The second browser has empty local storage.
      const clean = await browser.newContext({
        viewport: { width, height },
        storageState: { cookies: await page.context().cookies(), origins: [] },
      });
      try {
        const fresh = await clean.newPage();
        await fresh.goto(origin);
        await expect(fresh.locator("html")).toHaveAttribute("lang", "en");
        await fresh.locator(".profileBadge").click();
        await expect(fresh.getByLabel("Show age group in feed")).toBeChecked();
        await fresh.getByLabel("Language").selectOption("ko");
        await expect(fresh.locator("html")).toHaveAttribute("lang", "ko");
        await expect.poll(async () => (await api("home")).user.lang).toBe("ko");
      } finally {
        await clean.close();
      }
    },
  );
}

test("a failed settings save restores the last saved language", async ({
  page,
}) => {
  const response = await page.request.post("/api/v1/demo", {
    headers: { Origin: "http://127.0.0.1:4327" },
    data: {
      adult: true,
      nickname: "설정 검수",
      avatar: "✿",
      age: "30",
      lang: "ko",
    },
  });
  expect(response.ok()).toBe(true);
  await page.goto("/");
  await expect(page.getByText("로컬 데모", { exact: true })).toBeVisible();
  await page.locator(".profileBadge").click();
  await page.route("**/api/v1/settings", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "unavailable" }),
    }),
  );
  await page.getByLabel("Language").selectOption("en");
  await expect(page.locator("main [role='alert']")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
});
