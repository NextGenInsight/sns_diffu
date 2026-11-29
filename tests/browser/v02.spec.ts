import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

test.use({ serviceWorkers: "block" });
for (const [device, width, height, lang] of [
  ["mobile", 390, 844, "ko"],
  ["desktop", 1440, 900, "en"],
] as const) {
  test(
    device + " adaptive report, consent, export and preview in " + lang,
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const en = lang === "en",
        origin = "http://127.0.0.1:4327";
      const api = async (action: string, data = {}) => {
        const r = await page.request.post("/api/v1/" + action, {
          data,
          headers: { Origin: origin },
        });
        expect(r.ok()).toBe(true);
        return r.json();
      };
      const shot = async (name: string) => {
        if (process.env.ALPHA_SCREENSHOT_DIR) {
          const dir = join(process.env.ALPHA_SCREENSHOT_DIR, device);
          await mkdir(dir, { recursive: true });
          await page.screenshot({
            path: join(dir, name + ".png"),
            animations: "disabled",
          });
        }
      };
      await page.setViewportSize({ width, height });
      await api("demo", {
        adult: true,
        age: "30",
        avatar: "☀",
        nickname: "Mori",
        lang,
        type: "INFP",
      });
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "canShare", {
          configurable: true,
          value: () => true,
        });
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: async (data: ShareData) => {
            document.body.dataset.sharedFile = data.files?.[0]?.type;
          },
        });
      });
      await page.route("**/images/assessments/s1-b.webp", (route) =>
        route.fulfill({ status: 404, body: "" }),
      );
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await page
        .getByRole("button", {
          name: en ? /Take the quick test/ : /가볍게 시작하기/,
        })
        .click();
      const dialog = page.locator("dialog"),
        choices = dialog.locator(".choices button");
      await expect(choices.last().locator("img")).toHaveAttribute(
        "src",
        "/art/quiet.svg",
      );
      await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
      await choices.first().click();
      await dialog
        .getByRole("button", { name: en ? "Back" : "이전", exact: true })
        .click();
      await expect(dialog.locator("progress")).toHaveAttribute("value", "1");
      for (let i = 0; i < 12; i++) {
        if (i === 8)
          await dialog
            .getByRole("button", {
              name: en ? "It depends" : "상황에 따라 달라요",
            })
            .click();
        else await choices.nth(i === 4 ? 1 : 0).click();
      }
      await expect(dialog.getByRole("heading", { name: "XSTJ" })).toBeVisible();
      expect((await api("home")).user.type).toBe("INFP");
      await dialog
        .getByRole("button", {
          name: en ? "Explore uncertain dimensions" : "불확실한 축 더 알아보기",
        })
        .click();
      await expect(dialog.locator("progress")).toHaveAttribute("max", "2");
      await choices.last().click();
      await choices.last().click();
      await expect(dialog.getByRole("heading", { name: "ISTJ" })).toBeVisible();
      await expect(dialog).toContainText("INFP");
      await expect(dialog).toContainText("75%");
      await shot("09-result");
      const download = page.waitForEvent("download");
      await dialog
        .getByRole("button", {
          name: en ? "Save result card" : "결과 카드 저장",
        })
        .click();
      expect((await download).suggestedFilename()).toBe("ISTJ-result.png");
      await dialog
        .getByRole("button", { name: en ? "Share image" : "이미지 공유" })
        .click();
      await expect(page.locator("body")).toHaveAttribute(
        "data-shared-file",
        "image/png",
      );
      const y = await page.evaluate(() => scrollY);
      await dialog
        .locator(".modalBody")
        .evaluate((el) => (el.scrollTop = el.scrollHeight));
      const close = dialog.locator(".modalTop button");
      await expect(close).toBeInViewport();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      await dialog
        .getByRole("button", {
          name: en
            ? "Apply this result to my profile"
            : "이 결과를 프로필에 반영",
        })
        .click();
      await expect.poll(async () => (await api("home")).user.type).toBe("ISTJ");
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
      await api("post", { topic: "work", body: "QA " + device });
      const nav = page.locator(
        device === "mobile" ? ".mobileNav" : "header nav",
      );
      await nav
        .getByRole("button", { name: en ? "Feed" : "피드", exact: true })
        .click();
      await page
        .locator(".feedTabs")
        .getByRole("button", { name: en ? "Latest" : "최신순", exact: true })
        .click();
      const post = page
        .locator(".socialPost")
        .filter({ hasText: "QA " + device });
      const reaction = post.locator(".postActions button").first();
      await reaction.click();
      await expect(reaction).toHaveAttribute("aria-pressed", "true");
      await expect(reaction.locator("b")).toHaveText("1");
      const save = post.locator(".postActions button").last();
      await save.click();
      await expect(save).toHaveAttribute("aria-pressed", "true");
      await save.click();
      await expect(save).toHaveAttribute("aria-pressed", "false");
      const before = (await api("home")).votes;
      await page.goto("/ui-preview?lang=" + lang);
      await expect(
        page.getByRole("heading", {
          name: en ? "Developer UI preview" : "개발자 UI 미리보기",
        }),
      ).toBeVisible();
      await expect(
        page.locator(".insight details").first().locator(".insightBar"),
      ).toHaveCount(16);
      await shot("10-preview");
      expect((await api("home")).votes).toEqual(before);
      expect(errors).toEqual([]);
    },
  );
}
