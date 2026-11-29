import {
  actors,
  btn,
  pageFor,
  nav,
  api,
  home,
  step,
  shot,
  finish,
  expect,
  browser,
  base,
} from "./session.mjs";
const ps = await Promise.all(actors.map((_, i) => pageFor(i))),
  g = ps[0];
const fixture = async (p) =>
  (await api(p, "feed", { mode: "forYou" })).data.items
    .filter((x) => x.body.includes("QA 대조군"))
    .map((x) => x.body);
const card = (p, label) =>
  p.locator(".socialPost").filter({ has: p.getByText(label, { exact: true }) });
async function action(p, label, name) {
  const row = card(p, label);
  await expect(row).toBeVisible();
  await row.locator(".postMenu summary").click();
  await btn(row, name).click();
  await expect(row).toHaveCount(0);
}
await step(0, "controlled-ranking", async () => {
  await nav(g, "피드");
  const before = await fixture(g);
  for (const i of [1, 3]) {
    const row = card(g, "[합성 QA 대조군] hobby " + i);
    for (const j of [0, 3]) {
      const b = row.locator(".postActions button").nth(j);
      await b.click();
      await expect(b).toHaveAttribute("aria-pressed", "true");
    }
  }
  const after = await fixture(g);
  const unacted = (x) =>
    x.filter((v) => !["hobby 1", "hobby 3"].some((s) => v.endsWith(s)));
  const unchanged =
    JSON.stringify(unacted(before)) === JSON.stringify(unacted(after));
  await action(g, "[합성 QA 대조군] hobby 3", "숨기기");
  const hidden = await fixture(g);
  await g.locator(".profileBadge").click();
  const settings = g
    .locator("details")
    .filter({ has: g.locator("input[name=topics]") });
  await settings.locator("summary").click();
  await settings.locator("[name=topics][value=hobby]").check();
  await btn(settings, "저장").click();
  await expect
    .poll(async () => (await home(g)).user.preferences.topics)
    .toContain("hobby");
  const pref = await fixture(g);
  return { before, after, unactedSameOrder: unchanged, hidden, pref };
});
await step(0, "additional-block", async () => {
  await nav(g, "피드");
  await action(g, "[합성 QA 대조군] life 0", "차단");
  return !(await fixture(g)).some((x) => x.endsWith("life 0"));
});
await step(1, "additional-report", async () => {
  await nav(ps[1], "피드");
  await action(ps[1], "[합성 QA 대조군] life 4", "신고");
  return !(await fixture(ps[1])).some((x) => x.endsWith("life 4"));
});
await step("all", "profile-isolation", async () => {
  const previous = await Promise.all(ps.map(home));
  await ps[2].locator(".profileBadge").click();
  const selected = ps[2].locator("select[name=type]").first();
  await selected.selectOption("ISFJ");
  await btn(ps[2], "무료 수동 업데이트").click();
  await expect.poll(async () => (await home(ps[2])).user.type).toBe("ISFJ");
  for (const i of [0, 1, 3])
    expect((await home(ps[i])).user.type).toBe(previous[i].user.type);
  await selected.selectOption("ENTJ");
  await btn(ps[2], "무료 수동 업데이트").click();
  await expect.poll(async () => (await home(ps[2])).user.type).toBe("ENTJ");
  return ["INTJ", "INFP", "ENTJ", "ISTJ"];
});
await step(0, "cold-language-and-focus", async () => {
  await g.locator(".profileBadge").click();
  await g.getByLabel("언어").selectOption("en");
  await expect.poll(async () => (await home(g)).user.lang).toBe("en");
  const fresh = await browser.newContext({
    viewport: { width: 360, height: 800 },
    storageState: { cookies: await g.context().cookies(), origins: [] },
  });
  const p = await fresh.newPage();
  await p.goto(base);
  await expect(p.locator("html")).toHaveAttribute("lang", "en");
  await p.locator(".profileBadge").click();
  await btn(p, "Quick test").click();
  await p.keyboard.press("Tab");
  const trapped = await p.evaluate(
    () => !!document.activeElement.closest("dialog"),
  );
  await expect(p.locator("dialog .modalTop button")).toBeInViewport();
  const overflow = await p.evaluate(
    () => getComputedStyle(document.body).overflow,
  );
  await p.keyboard.press("Escape");
  await expect(p.locator("dialog")).toBeHidden();
  await p.getByLabel("Language").selectOption("ko");
  await expect.poll(async () => (await home(g)).user.lang).toBe("ko");
  await fresh.close();
  return { trapped, overflow };
});
await finish("controls");
