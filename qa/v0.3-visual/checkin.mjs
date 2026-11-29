import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const dir = dirname(fileURLToPath(import.meta.url)),
  base = "http://127.0.0.1:4327",
  manifest = JSON.parse(
    await readFile(join(dir, "../../IMAGE_MANIFEST.json"), "utf8"),
  ).questions;
if (
  (await (await fetch(base + "/qa-visual-marker.txt")).text()) !==
  "isolated-v03-checkin"
)
  throw Error("visual QA scratch server required");
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  browser = await chromium.launch({
    executablePath: existsSync(chrome) ? chrome : undefined,
  });
const results = [];
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await p.goto(base);
  await expect(p.getByText("로컬 데모", { exact: true })).toBeVisible();
  await p.locator(".profileBadge").click();
  await p.locator("[name=nickname]").fill("[합성 QA] 그림 점검");
  await p.locator("[name=adult]").check();
  await p.getByRole("button", { name: "프로필 만들기" }).click();
  await expect(p.getByRole("button", { name: "로그아웃" })).toBeVisible();
  for (const lang of ["ko", "en"]) {
    await p.locator(".profileBadge").click();
    if (lang === "en") {
      await p.getByLabel("Language").selectOption("en");
      await expect(p.locator("html")).toHaveAttribute("lang", "en");
    }
    await p
      .locator(".mobileNav")
      .getByRole("button", {
        name: lang === "ko" ? "오늘" : "Today",
        exact: true,
      })
      .click();
    await p
      .locator(".faces img")
      .first()
      .evaluate((img) => img.decode());
    await p.screenshot({
      path: join(dir, "screenshots", lang, "home.png"),
      animations: "disabled",
    });
    await p
      .locator(".mobileNav")
      .getByRole("button", {
        name: lang === "ko" ? "피드" : "Feed",
        exact: true,
      })
      .click();
    await p.locator(".feedCheck button").click();
    const d = p.locator("dialog");
    for (const group of ["mood", "energy", "social"]) {
      const im = d.locator(".option img");
      await expect(im).toHaveCount(3);
      for (const [i, item] of Object.values(
        manifest[group].options,
      ).entries()) {
        await expect(im.nth(i)).toHaveAttribute("src", item.src);
        await expect(im.nth(i)).toHaveAttribute("alt", item.alt[lang]);
        await im.nth(i).evaluate((img) => img.decode());
        await expect(im.nth(i)).toBeInViewport({ ratio: 1 });
      }
      await p.screenshot({
        path: join(dir, "screenshots", lang, group + ".png"),
        animations: "disabled",
      });
      results.push({ lang, group, count: 3 });
      await d.locator(".option").nth(1).click();
    }
    await expect(d).toBeHidden();
  }
  console.log(results);
  await writeFile(join(dir, "checkin.json"), JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
