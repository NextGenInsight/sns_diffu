import { chromium, expect } from "@playwright/test";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { modes, polls } from "../../src/lib/bank.ts";
const dir = dirname(fileURLToPath(import.meta.url)),
  manifest = JSON.parse(
    await readFile(join(dir, "../../IMAGE_MANIFEST.json"), "utf8"),
  ).questions;
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({
    executablePath: existsSync(chrome) ? chrome : undefined,
  }),
  results = [],
  errors = [];
const lang = process.argv[2] ?? "ko",
  mode = process.argv[3] ?? "quick",
  width = lang === "en" ? 1440 : 390;
const p = await browser.newPage({
  viewport: { width, height: lang === "en" ? 900 : 844 },
});
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(10000);
const out = join(dir, "screenshots", lang);
await mkdir(out, { recursive: true });
try {
  await p.goto(
    process.argv.includes("--isolated")
      ? "http://127.0.0.1:4327/"
      : "http://127.0.0.1:4317/",
  );
  await expect(p.getByText("로컬 데모", { exact: true })).toBeVisible();
  await p.locator(".profileBadge").click();
  if (lang === "en") {
    await p.getByLabel("Language").selectOption("en");
    await expect(p.locator("html")).toHaveAttribute("lang", "en");
  }
  const d = p.locator("dialog");
  if (mode === "quick" || mode === "deep") {
    await p
      .getByRole("button", {
        name:
          lang === "en"
            ? mode === "quick"
              ? "Quick test"
              : "Explore in depth"
            : mode === "quick"
              ? "퀵 테스트"
              : "깊이 알아보기",
        exact: true,
      })
      .click();
    for (const [i, q] of modes[mode].entries()) {
      const images = d.locator(".choices img");
      await expect(d.locator("progress")).toHaveAttribute(
        "value",
        String(i + 1),
      );
      await expect(images).toHaveCount(2);
      const data = [];
      for (const [j, key] of ["a", "b"].entries()) {
        const item = manifest[q.id].options[key];
        await expect(images.nth(j)).toHaveAttribute("src", item.src);
        await expect(images.nth(j)).toHaveAttribute("alt", item.alt[lang]);
        await images.nth(j).evaluate((img) => img.decode());
        await expect(images.nth(j)).toBeInViewport({ ratio: 1 });
        data.push(
          await images.nth(j).evaluate((img) => ({
            src: img.getAttribute("src"),
            pixels: img.naturalWidth,
            width: img.clientWidth,
            alt: img.alt,
          })),
        );
      }
      if (mode === "quick" || i === 0)
        await p.screenshot({
          path: join(out, q.id + ".png"),
          animations: "disabled",
        });
      results.push({
        id: q.id,
        images: data,
        overflow: await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      });
      if (i < modes[mode].length - 1)
        await d.locator(".choices button").first().click();
    }
  } else {
    await p
      .locator(width < 700 ? ".mobileNav" : "header nav")
      .getByRole("button", {
        name: lang === "ko" ? "오늘" : "Today",
        exact: true,
      })
      .click();
    for (const q of polls) {
      const c = p
        .locator(".pollcard")
        .filter({ hasText: q.q[lang === "ko" ? 0 : 1] })
        .first();
      if (!(await c.isVisible())) await p.locator(".archive summary").click();
      await c.click();
      const im = d.locator(".choices img");
      for (const [j, key] of ["a", "b"].entries()) {
        await expect(im.nth(j)).toHaveAttribute(
          "src",
          manifest[q.id].options[key].src,
        );
        await im.nth(j).evaluate((img) => img.decode());
      }
      if (q.id === "comfort")
        await p.screenshot({ path: join(out, "community.png") });
      results.push({ id: q.id, options: 2 });
      await d.locator(".modalTop button").click();
      await expect(d).toBeHidden();
    }
  }
  expect(errors).toEqual([]);
  console.log(lang, mode, results.length);
} finally {
  await writeFile(
    join(dir, lang + "-" + mode + ".json"),
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
