import { chromium, expect } from "@playwright/test";
import { readFile, writeFile, mkdir, chmod } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
export { expect };
export const dir = dirname(fileURLToPath(import.meta.url)),
  base = "http://127.0.0.1:4327",
  root = (await readFile("/tmp/diffu-active-qa-root", "utf8")).trim();
if (!/^\/tmp\/diffu-userqa\.[a-zA-Z0-9]+$/.test(root))
  throw Error("isolated checkout required");
const marker = await readFile(join(root, "public/qa-run-id.txt"), "utf8");
if (
  (await (await fetch(base + "/qa-run-id.txt")).text()).trim() !== marker.trim()
)
  throw Error("QA server identity does not match its scratch directory");
export const actors = [
  ["GPT_테스터", "30", "INTJ", ["work"], 360, 800],
  ["Luna_QA", "20", "INFP", ["love", "life"], 390, 844],
  ["Alex_QA", "40", "ENTJ", ["work"], 430, 932],
  ["Nova_QA", "50", "ISTJ", ["hobby"], 1440, 900],
];
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const browser = await chromium.launch({
    executablePath: existsSync(chrome) ? chrome : undefined,
  }),
  log = [],
  issues = [];
export const btn = (p, s) => p.getByRole("button", { name: s, exact: true });
export async function pageFor(i, fresh = false) {
  const [, , , , width, height] = actors[i],
    path = join(root, "cookies-" + i + ".json");
  const ctx = await browser.newContext({
    viewport: { width, height },
    ...(existsSync(path) && !fresh ? { storageState: path } : {}),
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => issues.push([i, "page", e.message]));
  p.on("console", (e) => {
    if (e.type() === "error") issues.push([i, "console", e.text()]);
  });
  await p.goto(base);
  await expect(p.getByText("로컬 데모", { exact: true })).toBeVisible();
  return p;
}
export async function persist(p, i) {
  const path = join(root, "cookies-" + i + ".json");
  await writeFile(path, JSON.stringify(await p.context().storageState()), {
    mode: 0o600,
  });
  await chmod(path, 0o600);
}
export const nav = (p, s) =>
  btn(
    p.locator(p.viewportSize().width < 700 ? ".mobileNav" : "header nav"),
    s,
  ).click();
export const api = async (p, action, data = {}) => {
  const r = await p.request.post(base + "/api/v1/" + action, {
    headers: { Origin: base },
    data,
  });
  return { status: r.status(), data: await r.json() };
};
export const home = async (p) => (await api(p, "home")).data;
export async function step(i, name, fn) {
  try {
    const value = await fn();
    log.push({ i, name, ok: true, value });
  } catch (e) {
    log.push({ i, name, ok: false, error: String(e).slice(0, 1100) });
  }
  console.log(i, name, log.at(-1).ok, log.at(-1).error?.slice(0, 160) ?? "");
}
export async function shot(p, i, name) {
  const path = join(dir, "screenshots", String(actors[i][4]));
  await mkdir(path, { recursive: true });
  await p.screenshot({
    path: join(path, name + ".png"),
    animations: "disabled",
  });
  return p.evaluate(() => ({
    width: innerWidth,
    document: document.documentElement.scrollWidth,
    broken: [...document.images].filter((x) => x.complete && !x.naturalWidth)
      .length,
    smallestButtonFont: Math.min(
      ...[...document.querySelectorAll("button")]
        .filter((x) => x.offsetWidth)
        .map((x) => parseFloat(getComputedStyle(x).fontSize)),
    ),
  }));
}
export async function finish(name) {
  await writeFile(
    join(dir, name + ".json"),
    JSON.stringify({ log, issues }, null, 2),
  );
  await browser.close();
}
export async function poll(p, pattern) {
  await nav(p, "오늘");
  const card = p.locator(".pollcard").filter({ hasText: pattern }).first();
  if (!(await card.isVisible())) await p.locator(".archive summary").click();
  await card.click();
  return p.locator("dialog");
}
